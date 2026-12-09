import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { GitBranch, Play, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest, ApiError } from '../../services/api';
import { EventItem, SimulationItem } from '../../types';
import { StatusBadge, getVerificationTone } from '../../components/ui/StatusBadge';
import { formatCurrency, formatDateTimeShort } from '../../utils/format';

export function SimulationTab({ event }: { event: EventItem }) {
  const queryClient = useQueryClient();

  const [name, setName] = useState('Guest Surge / Tighter Budget Scenario');
  const [guestCount, setGuestCount] = useState(event.guestCount);
  const [budget, setBudget] = useState(event.budget);
  const [date, setDate] = useState(event.date.split('T')[0]);
  const [durationHours, setDurationHours] = useState(event.durationHours);
  const [location, setLocation] = useState(event.location);
  const [isOutdoor, setIsOutdoor] = useState(event.isOutdoor);
  const [cateringNotes, setCateringNotes] = useState(event.requirements?.catering || '');
  const [resourceNotes, setResourceNotes] = useState(
    (event.requirements?.equipment || []).join(', ')
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const simsQuery = useQuery({
    queryKey: ['event', event._id, 'simulations'],
    queryFn: () =>
      apiRequest<{ simulations: SimulationItem[] }>(`/api/events/${event._id}/simulations`),
  });

  const runSimMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ simulation: SimulationItem }>(`/api/events/${event._id}/simulations`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          guestCount: Number(guestCount),
          budget: Number(budget),
          date,
          durationHours: Number(durationHours),
          location,
          isOutdoor,
          cateringNotes,
          resourceNotes,
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'simulations'] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Simulation failed'),
  });

  const applyMutation = useMutation({
    mutationFn: (simulationId: string) =>
      apiRequest(`/api/events/${event._id}/simulations/${simulationId}/apply`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to apply simulation'),
  });

  const simulations = simsQuery.data?.simulations || [];

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded border border-[#EF7777]/30 bg-[#EF7777]/10 p-3 text-xs text-[#EF7777]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Isolated Scenario Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSimMutation.mutate();
        }}
        className="space-y-4 rounded-md border border-[#252A32] bg-[#13161B] p-5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252A32] pb-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <GitBranch className="h-4 w-4 text-[#8AA4FF]" />
              What-If Simulation Lab
            </div>
            <p className="mt-0.5 text-[#9299A4]">
              Test constraint changes in isolation. Your live event remains untouched unless you
              click Approve &amp; Apply.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setName('Guest Surge (+50% Guests)');
                setGuestCount(Math.round(event.guestCount * 1.5));
                setBudget(event.budget);
              }}
              className="rounded border border-[#252A32] bg-[#191D23] px-2.5 py-1 text-[11px] text-[#9299A4] hover:text-[#F5F5F5]"
            >
              Preset: +50% Guests
            </button>
            <button
              type="button"
              onClick={() => {
                setName('Budget Cut (-20%)');
                setGuestCount(event.guestCount);
                setBudget(Math.round(event.budget * 0.8));
              }}
              className="rounded border border-[#252A32] bg-[#191D23] px-2.5 py-1 text-[11px] text-[#9299A4] hover:text-[#F5F5F5]"
            >
              Preset: -20% Budget
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="sim-name" className="mb-1 block text-[#9299A4]">
              Scenario Name
            </label>
            <input
              id="sim-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="sim-guests" className="mb-1 block text-[#9299A4]">
              Simulated Guests (Orig: {event.guestCount})
            </label>
            <input
              id="sim-guests"
              type="number"
              required
              min={1}
              value={guestCount}
              onChange={(e) => setGuestCount(Number(e.target.value))}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label htmlFor="sim-budget" className="mb-1 block text-[#9299A4]">
              Simulated Budget ({event.currency}, Orig:{' '}
              {formatCurrency(event.budget, event.currency)})
            </label>
            <input
              id="sim-budget"
              type="number"
              required
              min={0}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 font-mono"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="sim-date" className="mb-1 block text-[#9299A4]">
              Date
            </label>
            <input
              id="sim-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-2"
            />
          </div>
          <div>
            <label htmlFor="sim-duration" className="mb-1 block text-[#9299A4]">
              Duration (hrs)
            </label>
            <input
              id="sim-duration"
              type="number"
              step="0.5"
              value={durationHours}
              onChange={(e) => setDurationHours(Number(e.target.value))}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sim-location" className="mb-1 block text-[#9299A4]">
              Location / Venue Alternative
            </label>
            <input
              id="sim-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            placeholder="Simulated catering constraints"
            value={cateringNotes}
            onChange={(e) => setCateringNotes(e.target.value)}
            className="rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
          />
          <input
            placeholder="Simulated equipment / resource availability"
            value={resourceNotes}
            onChange={(e) => setResourceNotes(e.target.value)}
            className="rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-[#9299A4]">
            <input
              type="checkbox"
              checked={isOutdoor}
              onChange={(e) => setIsOutdoor(e.target.checked)}
            />
            Outdoor location
          </label>
          <button
            type="submit"
            disabled={runSimMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded bg-[#8AA4FF] px-4 py-2 font-semibold text-[#08090B] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {runSimMutation.isPending ? 'Running Agent Simulation...' : 'Run Isolated Simulation'}
          </button>
        </div>
      </form>

      {/* Scenario Comparison List */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9299A4]">
          Saved Scenarios ({simulations.length})
        </h3>
        {simulations.length === 0 ? (
          <div className="rounded-md border border-[#252A32] bg-[#13161B] p-6 text-center text-xs text-[#8D96A5]">
            No simulations run yet. Adjust constraints above and click Run Isolated Simulation.
          </div>
        ) : (
          simulations.map((sim) => (
            <div
              key={sim._id}
              className="rounded-md border border-[#252A32] bg-[#13161B] p-4 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#F5F5F5]">{sim.name}</span>
                    <StatusBadge
                      label={sim.status}
                      tone={sim.status === 'approved' ? 'success' : getVerificationTone(sim.status)}
                    />
                    {sim.comparison && (
                      <StatusBadge
                        label={sim.comparison.feasible ? 'Feasible' : 'Constrained'}
                        tone={sim.comparison.feasible ? 'success' : 'warning'}
                      />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-[#8D96A5]">
                    Created {formatDateTimeShort(sim.createdAt)}
                  </div>
                </div>

                {sim.status === 'completed' && (
                  <button
                    type="button"
                    disabled={applyMutation.isPending}
                    onClick={() => applyMutation.mutate(sim._id)}
                    className="inline-flex items-center gap-1.5 rounded bg-[#55C995] px-3 py-1.5 font-semibold text-[#08090B] hover:opacity-90"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve &amp; Apply to Event
                  </button>
                )}
              </div>

              {sim.comparison && (
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <div className="rounded border border-[#252A32] bg-[#191D23] p-2.5">
                    <div className="text-[#8D96A5]">Guest Change</div>
                    <div className="mt-1 font-mono text-[#F5F5F5]">
                      {sim.originalConstraints.guestCount} → {sim.modifiedConstraints.guestCount} (
                      {sim.comparison.guestDelta >= 0
                        ? `+${sim.comparison.guestDelta}`
                        : sim.comparison.guestDelta}
                      )
                    </div>
                  </div>
                  <div className="rounded border border-[#252A32] bg-[#191D23] p-2.5">
                    <div className="text-[#8D96A5]">Budget Change</div>
                    <div className="mt-1 font-mono text-[#F5F5F5]">
                      {formatCurrency(sim.originalConstraints.budget, event.currency)} →{' '}
                      {formatCurrency(sim.modifiedConstraints.budget, event.currency)}
                    </div>
                  </div>
                  <div className="rounded border border-[#252A32] bg-[#191D23] p-2.5">
                    <div className="text-[#8D96A5]">Per-Guest Budget</div>
                    <div className="mt-1 font-mono text-[#F5F5F5]">
                      {formatCurrency(sim.comparison.perGuestBudgetOriginal, event.currency)} →{' '}
                      {formatCurrency(sim.comparison.perGuestBudgetSimulated, event.currency)}
                    </div>
                  </div>
                  <div className="rounded border border-[#252A32] bg-[#191D23] p-2.5">
                    <div className="text-[#8D96A5]">Audit Verdict</div>
                    <div className="mt-1 text-[#9299A4]">
                      {sim.generatedPlan?.verificationStatus?.replace(/_/g, ' ') || '—'}
                    </div>
                  </div>
                </div>
              )}

              {sim.comparison?.summary && (
                <p className="mt-3 text-[#9299A4]">{sim.comparison.summary}</p>
              )}

              {sim.comparison && sim.comparison.warnings.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[#E6B85C]">
                  {sim.comparison.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
