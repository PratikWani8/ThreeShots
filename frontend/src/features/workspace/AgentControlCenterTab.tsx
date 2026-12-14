import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ReactFlow,
  Background,
  Controls,
  Node,
  Edge,
  MarkerType,
  Handle,
  Position,
  useNodesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Play,
  BrainCircuit,
  Wrench,
  ShieldAlert,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, ApiError } from '../../services/api';
import { getSocket } from '../../services/socket';
import { AgentExecutionItem, AgentStatus, AgentType, EventItem } from '../../types';
import { StatusBadge, getVerificationTone } from '../../components/ui/StatusBadge';
import { formatDateTimeShort } from '../../utils/format';

interface AgentNodeData {
  title: string;
  role: string;
  status: AgentStatus;
  durationMs: number;
  cycle: number;
  summary: string;
  icon: 'mm' | 'wh' | 'da';
  [key: string]: unknown;
}

function AgentFlowNode({ data }: { data: AgentNodeData }) {
  const Icon = data.icon === 'mm' ? BrainCircuit : data.icon === 'wh' ? Wrench : ShieldAlert;
  const active = ['thinking', 'executing', 'reviewing'].includes(data.status);

  return (
    <div
      className={`w-64 cursor-grab rounded-md border bg-[#13161B] p-3.5 text-left transition-colors active:cursor-grabbing ${
        active
          ? 'border-[#8AA4FF]'
          : data.status === 'failed'
            ? 'border-[#EF7777]'
            : data.status === 'completed'
              ? 'border-[#55C995]/50'
              : 'border-[#252A32]'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!bg-[#8AA4FF]" />
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-[#8AA4FF]" />
          <span className="text-xs font-semibold text-[#F5F5F5]">{data.title}</span>
        </div>
        <StatusBadge label={data.status} tone={getVerificationTone(data.status)} pulse={active} />
      </div>
      <div className="mt-1 text-[11px] text-[#8D96A5]">{data.role}</div>
      <div className="mt-2.5 line-clamp-2 min-h-[2rem] text-[11px] text-[#9299A4]">
        {data.summary}
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-[#252A32] pt-2 font-mono text-[10px] text-[#8D96A5]">
        <span>Cycle {data.cycle || 0}</span>
        <span>{data.durationMs ? `${data.durationMs} ms` : '—'}</span>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-[#8AA4FF]" />
    </div>
  );
}

const nodeTypes = { agentNode: AgentFlowNode };

export function AgentControlCenterTab({
  event,
  autorun = false,
}: {
  event: EventItem;
  autorun?: boolean;
}) {
  const queryClient = useQueryClient();
  const [liveStatus, setLiveStatus] = useState<Record<AgentType, AgentStatus>>({
    mastermind: 'idle',
    workhorse: 'idle',
    devils_advocate: 'idle',
  });
  const [correctionRoute, setCorrectionRoute] = useState<{
    from: string;
    to: string;
    reason: string;
  } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const autorunStartedRef = useRef(false);

  const agentsQuery = useQuery({
    queryKey: ['event', event._id, 'agents'],
    queryFn: () =>
      apiRequest<{
        verificationStatus: string;
        verificationSummary: string;
        latestByAgent: Record<AgentType, AgentExecutionItem | null>;
      }>(`/api/events/${event._id}/agents`),
  });

  const executionsQuery = useQuery({
    queryKey: ['event', event._id, 'executions'],
    queryFn: () =>
      apiRequest<{ executions: AgentExecutionItem[] }>(`/api/events/${event._id}/executions`),
  });

  const { mutate: triggerPlan, isPending: isPlanning } = useMutation({
    mutationFn: () =>
      apiRequest(`/api/events/${event._id}/plan`, {
        method: 'POST',
      }),
    onMutate: () => {
      setRunError(null);
      setCorrectionRoute(null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
    },
    onError: (err) => {
      setRunError(err instanceof ApiError ? err.message : 'Orchestration failed');
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
    },
  });

  const acceptManualReviewMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ event: EventItem }>(`/api/events/${event._id}/verification/accept`, {
        method: 'POST',
      }),
    onMutate: () => {
      setRunError(null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'agents'] });
    },
    onError: (err) => {
      setRunError(err instanceof ApiError ? err.message : 'Failed to accept manual review');
    },
  });

  // Trigger autorun once when navigated from Create Event
  useEffect(() => {
    if (autorun && !autorunStartedRef.current && event.status === 'draft') {
      autorunStartedRef.current = true;
      triggerPlan();
    }
  }, [autorun, event.status, triggerPlan]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.emit('join:event', event._id);

    const onStarted = (p: { agentType: AgentType; status: AgentStatus }) => {
      setLiveStatus((prev) => ({ ...prev, [p.agentType]: p.status }));
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'executions'] });
    };
    const onCompleted = (p: { agentType: AgentType }) => {
      setLiveStatus((prev) => ({ ...prev, [p.agentType]: 'completed' }));
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'executions'] });
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'agents'] });
    };
    const onFailed = (p: { agentType: AgentType }) => {
      setLiveStatus((prev) => ({ ...prev, [p.agentType]: 'failed' }));
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'executions'] });
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'agents'] });
    };
    const onCorrection = (p: { from: string; to: string; reasons: string[] }) => {
      setCorrectionRoute({ from: p.from, to: p.to, reason: p.reasons?.[0] || 'Revision required' });
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'executions'] });
    };
    const onPlanUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
    };

    socket.on('agent:started', onStarted);
    socket.on('agent:completed', onCompleted);
    socket.on('agent:failed', onFailed);
    socket.on('agent:correction', onCorrection);
    socket.on('plan:updated', onPlanUpdated);

    return () => {
      socket.emit('leave:event', event._id);
      socket.off('agent:started', onStarted);
      socket.off('agent:completed', onCompleted);
      socket.off('agent:failed', onFailed);
      socket.off('agent:correction', onCorrection);
      socket.off('plan:updated', onPlanUpdated);
    };
  }, [event._id, queryClient]);

  const latest = agentsQuery.data?.latestByAgent;
  const executions = useMemo(
    () => executionsQuery.data?.executions || [],
    [executionsQuery.data?.executions]
  );

  const getEffectiveStatus = useCallback(
    (agent: AgentType): AgentStatus => {
      if (isPlanning && liveStatus[agent] !== 'idle') return liveStatus[agent];
      return (latest?.[agent]?.status as AgentStatus) || 'idle';
    },
    [isPlanning, liveStatus, latest]
  );

  const getSummary = useCallback(
    (agent: AgentType, fallback: string) => {
      const out = latest?.[agent]?.output as Record<string, unknown> | undefined;
      if (!out) return latest?.[agent]?.errorMessage || fallback;
      return String(out.strategySummary || out.executionSummary || out.auditSummary || fallback);
    },
    [latest]
  );

  const nodeDataMap = useMemo<Record<AgentType, AgentNodeData>>(
    () => ({
      mastermind: {
        title: 'Mastermind',
        role: 'Strategic Planner',
        status: getEffectiveStatus('mastermind'),
        durationMs: latest?.mastermind?.durationMs || 0,
        cycle: latest?.mastermind?.cycleNumber || 0,
        summary: getSummary('mastermind', 'Awaiting event constraints to generate task DAG.'),
        icon: 'mm',
      },
      workhorse: {
        title: 'Workhorse',
        role: 'Execution Specialist',
        status: getEffectiveStatus('workhorse'),
        durationMs: latest?.workhorse?.durationMs || 0,
        cycle: latest?.workhorse?.cycleNumber || 0,
        summary: getSummary('workhorse', 'Converts task strategy into timed schedule & budget.'),
        icon: 'wh',
      },
      devils_advocate: {
        title: "Devil's Advocate",
        role: 'Independent Auditor',
        status: getEffectiveStatus('devils_advocate'),
        durationMs: latest?.devils_advocate?.durationMs || 0,
        cycle: latest?.devils_advocate?.cycleNumber || 0,
        summary: getSummary(
          'devils_advocate',
          'Audits schedules, budget ceilings & operational risks.'
        ),
        icon: 'da',
      },
    }),
    [latest, getEffectiveStatus, getSummary]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([
    {
      id: 'mastermind',
      type: 'agentNode',
      position: { x: 20, y: 80 },
      draggable: true,
      data: nodeDataMap.mastermind,
    },
    {
      id: 'workhorse',
      type: 'agentNode',
      position: { x: 400, y: 80 },
      draggable: true,
      data: nodeDataMap.workhorse,
    },
    {
      id: 'devils_advocate',
      type: 'agentNode',
      position: { x: 780, y: 80 },
      draggable: true,
      data: nodeDataMap.devils_advocate,
    },
  ]);

  useEffect(() => {
    setNodes((prev) =>
      prev.map((node) => {
        const nextData = nodeDataMap[node.id as AgentType];
        return nextData ? { ...node, data: nextData } : node;
      })
    );
  }, [nodeDataMap, setNodes]);

  const edges: Edge[] = useMemo(() => {
    const base: Edge[] = [
      {
        id: 'mm-wh',
        source: 'mastermind',
        target: 'workhorse',
        animated: isPlanning,
        style: { stroke: '#8AA4FF' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#8AA4FF' },
        label: 'Task DAG',
        labelStyle: { fill: '#9299A4', fontSize: 10 },
        labelBgStyle: { fill: '#13161B' },
      },
      {
        id: 'wh-da',
        source: 'workhorse',
        target: 'devils_advocate',
        animated: isPlanning,
        style: { stroke: '#55C995' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#55C995' },
        label: 'Schedule + Budget',
        labelStyle: { fill: '#9299A4', fontSize: 10 },
        labelBgStyle: { fill: '#13161B' },
      },
    ];

    if (correctionRoute || executions.some((e) => (e.cycleNumber || 1) > 1)) {
      const target = correctionRoute?.to === 'mastermind' ? 'mastermind' : 'workhorse';
      base.push({
        id: 'da-return',
        source: 'devils_advocate',
        target,
        animated: true,
        style: { stroke: '#E6B85C', strokeDasharray: '5 4' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#E6B85C' },
        label: 'Correction Loop',
        labelStyle: { fill: '#E6B85C', fontSize: 10 },
        labelBgStyle: { fill: '#13161B' },
      });
    }

    return base;
  }, [isPlanning, correctionRoute, executions]);

  return (
    <div className="space-y-4">
      {/* Control Header */}
      <div className="flex flex-col justify-between gap-4 rounded-md border border-[#252A32] bg-[#13161B] p-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold">Live Agent Control Center</h2>
            <StatusBadge
              label={event.verificationStatus.replace(/_/g, ' ')}
              tone={getVerificationTone(event.verificationStatus)}
              pulse={isPlanning}
            />
          </div>
          <p className="mt-1 text-xs text-[#9299A4]">
            {event.verificationSummary ||
              'Run orchestration to plan, schedule, budget, and independently audit this event.'}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {event.verificationStatus === 'requires_manual_review' && (
            <button
              type="button"
              disabled={acceptManualReviewMutation.isPending || isPlanning}
              onClick={() => acceptManualReviewMutation.mutate()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#55C995]/40 bg-[#55C995]/15 px-3.5 py-2 text-xs font-semibold text-[#55C995] hover:bg-[#55C995]/25 disabled:opacity-60"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {acceptManualReviewMutation.isPending ? 'Accepting...' : 'Accept Manual Review'}
            </button>
          )}
          <button
            type="button"
            disabled={isPlanning}
            onClick={() => triggerPlan()}
            className="inline-flex shrink-0 items-center gap-2 rounded bg-[#8AA4FF] px-4 py-2 text-xs font-semibold text-[#08090B] hover:bg-[#9FB4FF] disabled:opacity-60"
          >
            {isPlanning ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Orchestrating...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {executions.length > 0 ? 'Re-run Multi-Agent Planning' : 'Start AI Planning'}
              </>
            )}
          </button>
        </div>
      </div>

      {runError && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2 rounded-md border border-[#EF7777]/30 bg-[#EF7777]/10 p-3 text-xs text-[#EF7777]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <div className="font-medium">Orchestration Error</div>
            <div className="mt-0.5">{runError}</div>
          </div>
        </div>
      )}

      {correctionRoute && (
        <div className="rounded-md border border-[#E6B85C]/30 bg-[#E6B85C]/10 p-3 text-xs text-[#E6B85C]">
          <span className="font-semibold">Feedback Loop Triggered:</span> Returned from{' '}
          {correctionRoute.from} to {correctionRoute.to} — {correctionRoute.reason}
        </div>
      )}

      {/* React Flow Interactive Orchestration Graph */}
      <div
        role="region"
        aria-label="Multi-agent orchestration workflow diagram"
        className="h-[340px] w-full overflow-hidden rounded-md border border-[#252A32] bg-[#08090B]"
      >
        <p className="sr-only">
          Mastermind status: {getEffectiveStatus('mastermind')}. Workhorse status:{' '}
          {getEffectiveStatus('workhorse')}. Devil&apos;s Advocate status:{' '}
          {getEffectiveStatus('devils_advocate')}.
        </p>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          nodeTypes={nodeTypes}
          nodesDraggable
          panOnDrag
          zoomOnScroll
          minZoom={0.4}
          maxZoom={1.8}
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#191D23" gap={18} />
          <Controls position="bottom-left" />
        </ReactFlow>
      </div>

      {/* Expandable Execution Timeline & Logs */}
      <div className="rounded-md border border-[#252A32] bg-[#13161B]">
        <div className="flex items-center justify-between border-b border-[#252A32] px-4 py-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9299A4]">
            Persisted Agent Execution Log ({executions.length})
          </h3>
          <span className="font-mono text-[11px] text-[#8D96A5]">Max correction cycles: 3</span>
        </div>

        {executions.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#8D96A5]">
            No agent execution records yet. Click &ldquo;Start AI Planning&rdquo; to begin.
          </div>
        ) : (
          <div className="divide-y divide-[#252A32]">
            {executions.map((ex) => {
              const isOpen = expandedId === ex._id;
              return (
                <div key={ex._id} className="text-xs">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId(isOpen ? null : ex._id)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-[#191D23]/60"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-[#9299A4]" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-[#9299A4]" />
                      )}
                      <span className="font-medium capitalize text-[#F5F5F5]">
                        {ex.agentType.replace('_', ' ')}
                      </span>
                      <StatusBadge label={ex.status} tone={getVerificationTone(ex.status)} />
                      <span className="rounded bg-[#191D23] px-1.5 py-0.5 font-mono text-[10px] text-[#9299A4]">
                        Cycle {ex.cycleNumber} · Retry {ex.retryCount}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 font-mono text-[11px] text-[#8D96A5]">
                      <span>{ex.durationMs}ms</span>
                      <span>{formatDateTimeShort(ex.createdAt)}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-[#252A32] bg-[#08090B] p-4">
                      {ex.errorMessage && (
                        <div className="rounded border border-[#EF7777]/30 bg-[#EF7777]/10 p-2 text-[#EF7777]">
                          {ex.errorMessage}
                        </div>
                      )}
                      {ex.validationFindings ? (
                        <div>
                          <div className="mb-1 text-[11px] font-medium text-[#E6B85C]">
                            Deterministic Validation Findings
                          </div>
                          <pre className="max-h-40 overflow-auto rounded border border-[#252A32] bg-[#13161B] p-2.5 font-mono text-[11px] text-[#9299A4]">
                            {JSON.stringify(ex.validationFindings, null, 2)}
                          </pre>
                        </div>
                      ) : null}
                      <div className="grid gap-3 lg:grid-cols-2">
                        <div>
                          <div className="mb-1 text-[11px] font-medium text-[#9299A4]">
                            Input Context
                          </div>
                          <pre className="max-h-48 overflow-auto rounded border border-[#252A32] bg-[#13161B] p-2.5 font-mono text-[11px] text-[#9299A4]">
                            {JSON.stringify(ex.input, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 text-[11px] font-medium text-[#9299A4]">
                            Structured Output
                          </div>
                          <pre className="max-h-48 overflow-auto rounded border border-[#252A32] bg-[#13161B] p-2.5 font-mono text-[11px] text-[#9299A4]">
                            {JSON.stringify(ex.output || {}, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
