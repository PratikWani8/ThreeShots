import React, { Suspense, lazy } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { apiRequest } from '../services/api';
import { EventItem } from '../types';
import { StatusBadge, getVerificationTone } from '../components/ui/StatusBadge';

const OverviewTab = lazy(() =>
  import('../features/workspace/OverviewTab').then((m) => ({ default: m.OverviewTab }))
);
const AgentControlCenterTab = lazy(() =>
  import('../features/workspace/AgentControlCenterTab').then((m) => ({
    default: m.AgentControlCenterTab,
  }))
);
const ScheduleTab = lazy(() =>
  import('../features/workspace/ScheduleTab').then((m) => ({ default: m.ScheduleTab }))
);
const BudgetTab = lazy(() =>
  import('../features/workspace/BudgetTab').then((m) => ({ default: m.BudgetTab }))
);
const TasksTab = lazy(() =>
  import('../features/workspace/TasksTab').then((m) => ({ default: m.TasksTab }))
);
const GuestsTab = lazy(() =>
  import('../features/workspace/GuestsTab').then((m) => ({ default: m.GuestsTab }))
);
const VendorsTab = lazy(() =>
  import('../features/workspace/VendorsTab').then((m) => ({ default: m.VendorsTab }))
);
const RiskAnalysisTab = lazy(() =>
  import('../features/workspace/RiskAnalysisTab').then((m) => ({ default: m.RiskAnalysisTab }))
);
const SimulationTab = lazy(() =>
  import('../features/workspace/SimulationTab').then((m) => ({ default: m.SimulationTab }))
);
const DigitalTwinTab = lazy(() =>
  import('../features/workspace/DigitalTwinTab').then((m) => ({ default: m.DigitalTwinTab }))
);
const ReportsTab = lazy(() =>
  import('../features/workspace/ReportsTab').then((m) => ({ default: m.ReportsTab }))
);

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'ai-planning', label: 'AI Planning' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'budget', label: 'Budget' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'guests', label: 'Guests' },
  { id: 'vendors', label: 'Vendors' },
  { id: 'risks', label: 'Risk Analysis' },
  { id: 'simulation', label: 'Simulation' },
  { id: 'digital-twin', label: 'Digital Twin' },
  { id: 'reports', label: 'Reports' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function EventWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeTab = (searchParams.get('tab') as TabId) || 'overview';
  const autorun = searchParams.get('autorun') === '1';

  const eventQuery = useQuery({
    queryKey: ['event', id],
    queryFn: () => apiRequest<{ event: EventItem }>(`/api/events/${id}`),
    enabled: Boolean(id),
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiRequest(`/api/events/${id}`, { method: 'DELETE' }),
    onSuccess: () => navigate('/dashboard'),
  });

  const event = eventQuery.data?.event;

  return (
    <AppLayout
      breadcrumbs={[
        { label: 'Operations', to: '/dashboard' },
        { label: event ? event.name : 'Event Workspace' },
      ]}
      actions={
        event && (
          <div className="flex items-center gap-2">
            <StatusBadge
              label={event.verificationStatus.replace(/_/g, ' ')}
              tone={getVerificationTone(event.verificationStatus)}
            />
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${event.name}" permanently?`)) {
                  deleteMutation.mutate();
                }
              }}
              className="rounded border border-[#252A32] p-1.5 text-[#9299A4] hover:border-[#EF7777]/50 hover:text-[#EF7777]"
              aria-label={`Delete event ${event.name}`}
              title="Delete event"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )
      }
    >
      {eventQuery.isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="h-48 animate-pulse rounded-md border border-[#252A32] bg-[#13161B]"
        >
          <span className="sr-only">Loading event workspace...</span>
        </div>
      ) : eventQuery.isError || !event ? (
        <div
          role="alert"
          className="rounded-md border border-[#EF7777]/30 bg-[#EF7777]/10 p-6 text-xs text-[#EF7777]"
        >
          Unable to load event workspace. You may not have access or the event does not exist.
        </div>
      ) : (
        <div className="space-y-5">
          <div
            role="tablist"
            aria-label="Event workspace sections"
            className="flex gap-1 overflow-x-auto border-b border-[#252A32] pb-2"
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  aria-selected={selected}
                  type="button"
                  onClick={() => setSearchParams({ tab: tab.id })}
                  className={`shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'border border-[#252A32] bg-[#191D23] text-[#F5F5F5]'
                      : 'border border-transparent text-[#9299A4] hover:text-[#F5F5F5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
            <Suspense
              fallback={
                <div
                  role="status"
                  aria-live="polite"
                  className="h-40 animate-pulse rounded-md border border-[#252A32] bg-[#13161B] p-4 text-xs text-[#9299A4]"
                >
                  Loading module...
                </div>
              }
            >
              {activeTab === 'overview' && <OverviewTab event={event} />}
              {activeTab === 'ai-planning' && (
                <AgentControlCenterTab event={event} autorun={autorun} />
              )}
              {activeTab === 'schedule' && <ScheduleTab event={event} />}
              {activeTab === 'budget' && <BudgetTab event={event} />}
              {activeTab === 'tasks' && <TasksTab event={event} />}
              {activeTab === 'guests' && <GuestsTab event={event} />}
              {activeTab === 'vendors' && <VendorsTab event={event} />}
              {activeTab === 'risks' && <RiskAnalysisTab event={event} />}
              {activeTab === 'simulation' && <SimulationTab event={event} />}
              {activeTab === 'digital-twin' && <DigitalTwinTab event={event} />}
              {activeTab === 'reports' && <ReportsTab event={event} />}
            </Suspense>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
