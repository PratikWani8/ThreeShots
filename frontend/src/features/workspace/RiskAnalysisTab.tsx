import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CloudRain, ShieldAlert, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { EventItem, RiskItem } from '../../types';
import { StatusBadge, getVerificationTone } from '../../components/ui/StatusBadge';
import { formatDateTimeShort } from '../../utils/format';

interface WeatherResponse {
  isOutdoor: boolean;
  forecast: {
    available: boolean;
    provider: string;
    retrievedAt: string;
    locationResolved?: string;
    eventDate: string;
    summary?: string;
    temperatureMaxC?: number;
    temperatureMinC?: number;
    precipitationProbability?: number;
    windSpeedMaxKmh?: number;
    risks: string[];
    recommendations: string[];
    unavailableReason?: string;
  };
}

export function RiskAnalysisTab({ event }: { event: EventItem }) {
  const queryClient = useQueryClient();
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const risksQuery = useQuery({
    queryKey: ['event', event._id, 'risks', severityFilter, statusFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (severityFilter) qs.set('severity', severityFilter);
      if (statusFilter) qs.set('status', statusFilter);
      return apiRequest<{ risks: RiskItem[] }>(`/api/events/${event._id}/risks?${qs.toString()}`);
    },
  });

  const weatherQuery = useQuery({
    queryKey: ['event', event._id, 'weather'],
    queryFn: () => apiRequest<WeatherResponse>(`/api/events/${event._id}/weather`),
  });

  const updateRiskMutation = useMutation({
    mutationFn: ({ riskId, status }: { riskId: string; status: RiskItem['status'] }) =>
      apiRequest(`/api/events/${event._id}/risks/${riskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['event', event._id, 'risks'] }),
  });

  const risks = risksQuery.data?.risks || [];
  const wx = weatherQuery.data?.forecast;

  return (
    <div className="space-y-5">
      {/* Weather Contingency Panel */}
      <div className="rounded-md border border-[#252A32] bg-[#13161B] p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudRain className="h-4 w-4 text-[#8AA4FF]" />
            <h3 className="text-sm font-semibold">Weather Contingency Intelligence</h3>
            <StatusBadge
              label={event.isOutdoor ? 'Outdoor Event' : 'Indoor Event'}
              tone={event.isOutdoor ? 'warning' : 'neutral'}
            />
          </div>
          {wx && (
            <span className="font-mono text-[11px] text-[#8D96A5]">
              {wx.provider} · {formatDateTimeShort(wx.retrievedAt)}
            </span>
          )}
        </div>

        {weatherQuery.isLoading ? (
          <p className="mt-2 text-[#9299A4]">Querying real weather forecast provider...</p>
        ) : wx?.available ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <div className="rounded border border-[#252A32] bg-[#191D23] p-3">
              <div className="text-[#8D96A5]">Location &amp; Conditions</div>
              <div className="mt-1 font-medium text-[#F5F5F5]">
                {wx.locationResolved} — {wx.summary}
              </div>
            </div>
            <div className="rounded border border-[#252A32] bg-[#191D23] p-3">
              <div className="text-[#8D96A5]">Temperature Range</div>
              <div className="mt-1 font-mono text-[#F5F5F5]">
                {wx.temperatureMinC}°C – {wx.temperatureMaxC}°C
              </div>
            </div>
            <div className="rounded border border-[#252A32] bg-[#191D23] p-3">
              <div className="text-[#8D96A5]">Rain / Wind</div>
              <div className="mt-1 font-mono text-[#F5F5F5]">
                {wx.precipitationProbability}% rain · {wx.windSpeedMaxKmh} km/h
              </div>
            </div>
            <div className="rounded border border-[#252A32] bg-[#191D23] p-3">
              <div className="text-[#8D96A5]">Contingency Guidance</div>
              <div className="mt-1 text-[#9299A4]">
                {wx.recommendations[0] || 'Standard standby.'}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-2 rounded border border-[#252A32] bg-[#08090B] p-3 text-[#9299A4]">
            Weather forecast unavailable:{' '}
            {wx?.unavailableReason || 'Provider could not return forecast data.'}
            {event.isOutdoor && (
              <div className="mt-1 text-[#E6B85C]">
                Outdoor fallback recommendation: Confirm indoor backup hall or tented cover 72 hours
                before event.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Risk Matrix + Filters */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-md border border-[#252A32] bg-[#13161B] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#9299A4]">
            5×5 Risk Matrix (Impact vs Probability)
          </h3>
          <div className="grid grid-cols-5 gap-1">
            {[5, 4, 3, 2, 1].map((impact) =>
              [1, 2, 3, 4, 5].map((prob) => {
                const count = risks.filter(
                  (r) => r.impact === impact && r.probability === prob
                ).length;
                const score = impact * prob;
                const cellColor =
                  score >= 16
                    ? 'bg-[#EF7777]/20 border-[#EF7777]/40 text-[#EF7777]'
                    : score >= 9
                      ? 'bg-[#E6B85C]/20 border-[#E6B85C]/40 text-[#E6B85C]'
                      : 'bg-[#191D23] border-[#252A32] text-[#9299A4]';
                return (
                  <div
                    key={`${impact}-${prob}`}
                    title={`Impact ${impact}, Probability ${prob}`}
                    className={`flex h-10 items-center justify-center rounded border font-mono text-xs ${cellColor}`}
                  >
                    {count > 0 ? count : ''}
                  </div>
                );
              })
            )}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-[#8D96A5]">
            <span>Low Prob (1)</span>
            <span>Probability →</span>
            <span>High Prob (5)</span>
          </div>
        </div>

        {/* Risk List */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#252A32] bg-[#13161B] px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <ShieldAlert className="h-4 w-4 text-[#E6B85C]" />
              Audit &amp; Operational Risks ({risks.length})
            </div>
            <div className="flex gap-2 text-xs">
              <select
                aria-label="Filter risks by severity"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="rounded border border-[#252A32] bg-[#08090B] px-2 py-1"
              >
                <option value="">All severities</option>
                <option value="critical">critical</option>
                <option value="high">high</option>
                <option value="medium">medium</option>
                <option value="low">low</option>
              </select>
              <select
                aria-label="Filter risks by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded border border-[#252A32] bg-[#08090B] px-2 py-1"
              >
                <option value="">All statuses</option>
                <option value="open">open</option>
                <option value="mitigated">mitigated</option>
                <option value="accepted">accepted</option>
                <option value="resolved">resolved</option>
              </select>
            </div>
          </div>

          {risks.length === 0 ? (
            <div className="rounded-md border border-[#252A32] bg-[#13161B] p-6 text-center text-xs text-[#8D96A5]">
              No risks recorded matching filters. Run Devil&apos;s Advocate audit in AI Planning.
            </div>
          ) : (
            <div className="space-y-3">
              {risks.map((r) => (
                <div
                  key={r._id}
                  className="rounded-md border border-[#252A32] bg-[#13161B] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#F5F5F5]">{r.title}</span>
                        <StatusBadge label={r.severity} tone={getVerificationTone(r.severity)} />
                        <span className="rounded bg-[#191D23] px-1.5 py-0.5 text-[10px] text-[#9299A4]">
                          {r.category}
                        </span>
                        {r.isAssumption && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#E6B85C]">
                            <AlertTriangle className="h-3 w-3" />
                            AI Audit Estimate
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[#9299A4]">{r.description}</p>
                    </div>
                    <select
                      aria-label={`Resolution status for risk ${r.title}`}
                      value={r.status}
                      onChange={(e) =>
                        updateRiskMutation.mutate({
                          riskId: r._id,
                          status: e.target.value as RiskItem['status'],
                        })
                      }
                      className="rounded border border-[#252A32] bg-[#08090B] px-2 py-1"
                    >
                      <option value="open">open</option>
                      <option value="mitigated">mitigated</option>
                      <option value="accepted">accepted</option>
                      <option value="resolved">resolved</option>
                    </select>
                  </div>
                  <div className="mt-3 grid gap-2 border-t border-[#252A32] pt-2.5 sm:grid-cols-2">
                    <div>
                      <span className="font-medium text-[#55C995]">Mitigation: </span>
                      <span className="text-[#9299A4]">{r.mitigation}</span>
                    </div>
                    <div>
                      <span className="font-medium text-[#E6B85C]">Contingency: </span>
                      <span className="text-[#9299A4]">{r.contingencyAction}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
