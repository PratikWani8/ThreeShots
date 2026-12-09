import { addDays } from 'date-fns';
import { Types } from 'mongoose';
import crypto from 'crypto';
import { Event } from '../models/Event.js';
import { AgentExecution, AgentType } from '../models/AgentExecution.js';
import { Task } from '../models/Task.js';
import { Schedule } from '../models/Schedule.js';
import { Budget } from '../models/Budget.js';
import { Risk } from '../models/Risk.js';
import { runMastermindAgent } from '../agents/mastermind.js';
import { runWorkhorseAgent } from '../agents/workhorse.js';
import { runDevilsAdvocateAgent } from '../agents/devilsAdvocate.js';
import { LLMTransport } from '../agents/groqClient.js';
import {
  runDeterministicAudit,
  validateBudgetAllocations,
  validateTaskGraph,
} from './deterministicValidator.js';
import { buildScheduleActivities } from './simulationOrchestrator.js';
import { emitEventUpdate } from '../sockets/socketServer.js';
import { logActivity } from '../utils/activityLogger.js';
import { AppError } from '../middleware/errorHandler.js';
import { DevilsAdvocateOutput, MastermindOutput, WorkhorseOutput } from '../validators/schemas.js';

export const MAX_CORRECTION_CYCLES = 3;

export interface OrchestrationOptions {
  eventId: string;
  userId: string;
  transport?: LLMTransport;
  maxCorrectionCycles?: number;
}

async function createAndEmitExecution(params: {
  eventId: string;
  runId: string;
  agentType: AgentType;
  status: 'thinking' | 'executing' | 'reviewing';
  input: unknown;
  cycleNumber: number;
  retryCount: number;
  parentExecutionId?: Types.ObjectId | null;
}) {
  const exec = await AgentExecution.create({
    eventId: params.eventId,
    runId: params.runId,
    agentType: params.agentType,
    status: params.status,
    input: params.input,
    cycleNumber: params.cycleNumber,
    retryCount: params.retryCount,
    parentExecutionId: params.parentExecutionId || null,
  });

  emitEventUpdate(params.eventId, 'agent:started', {
    executionId: exec._id.toString(),
    runId: params.runId,
    agentType: params.agentType,
    status: params.status,
    cycleNumber: params.cycleNumber,
    retryCount: params.retryCount,
    timestamp: exec.createdAt,
  });

  emitEventUpdate(
    params.eventId,
    `agent:${params.status === 'reviewing' ? 'review' : 'thinking'}`,
    {
      executionId: exec._id.toString(),
      agentType: params.agentType,
      status: params.status,
      cycleNumber: params.cycleNumber,
    }
  );

  return exec;
}

export async function orchestrateEventPlan(options: OrchestrationOptions) {
  const maxCycles = options.maxCorrectionCycles ?? MAX_CORRECTION_CYCLES;

  const existing = await Event.findById(options.eventId);
  if (!existing) {
    throw new AppError('Event not found', 404);
  }

  // Atomic concurrency guard: prevent duplicate simultaneous orchestration runs on the same event
  const event = await Event.findOneAndUpdate(
    { _id: options.eventId, verificationStatus: { $ne: 'in_progress' } },
    {
      $set: {
        status: 'planning',
        verificationStatus: 'in_progress',
        verificationSummary: 'Multi-agent orchestration in progress.',
      },
    },
    { returnDocument: 'after' }
  );

  if (!event) {
    throw new AppError(
      'AI planning is already in progress for this event. Please wait for the current run to finish.',
      409
    );
  }

  const runId = `run_${crypto.randomBytes(6).toString('hex')}`;

  await logActivity({
    eventId: event._id,
    userId: options.userId,
    actor: 'Orchestration Engine',
    action: 'ORCHESTRATION_STARTED',
    details: `Started multi-agent planning run ${runId} for "${event.name}".`,
  });

  let mastermindOutput: MastermindOutput | null = null;
  let workhorseOutput: WorkhorseOutput | null = null;
  let devilsOutput: DevilsAdvocateOutput | null = null;
  let lastExecId: Types.ObjectId | null = null;

  let needsMastermind = true;
  let mastermindFeedback: string[] = [];
  let workhorseFeedback: string[] = [];
  let verified = false;
  let cyclesExecuted = 0;

  try {
    for (let cycle = 1; cycle <= maxCycles; cycle++) {
      cyclesExecuted = cycle;

      if (needsMastermind || !mastermindOutput) {
        const mastermindInput = {
          event: {
            name: event.name,
            category: event.category,
            description: event.description,
            date: event.date.toISOString().split('T')[0],
            durationHours: event.durationHours,
            startTime: event.startTime,
            endTime: event.endTime,
            location: event.location,
            isOutdoor: event.isOutdoor,
            guestCount: event.guestCount,
            budget: event.budget,
            currency: event.currency,
            style: event.style,
            requirements: event.requirements,
          },
          correctionFeedback: mastermindFeedback,
        };

        const mmExec = await createAndEmitExecution({
          eventId: options.eventId,
          runId,
          agentType: 'mastermind',
          status: 'thinking',
          input: mastermindInput,
          cycleNumber: cycle,
          retryCount: cycle - 1,
          parentExecutionId: lastExecId,
        });

        const mmStart = Date.now();
        try {
          mastermindOutput = await runMastermindAgent(mastermindInput, options.transport);
          const taskGraphIssues = validateTaskGraph(mastermindOutput.tasks);

          mmExec.output = mastermindOutput;
          mmExec.durationMs = Date.now() - mmStart;
          mmExec.validationFindings = { taskGraphIssues };
          mmExec.status = 'completed';
          await mmExec.save();

          lastExecId = mmExec._id as Types.ObjectId;
          emitEventUpdate(options.eventId, 'agent:completed', {
            executionId: mmExec._id.toString(),
            agentType: 'mastermind',
            status: 'completed',
            durationMs: mmExec.durationMs,
            cycleNumber: cycle,
            summary: mastermindOutput.strategySummary,
          });

          if (taskGraphIssues.length > 0) {
            mastermindFeedback = taskGraphIssues;
            emitEventUpdate(options.eventId, 'agent:correction', {
              from: 'deterministic_validator',
              to: 'mastermind',
              reasons: taskGraphIssues,
              cycleNumber: cycle,
            });
            if (cycle < maxCycles) {
              needsMastermind = true;
              continue;
            }
          }
          needsMastermind = false;
        } catch (err) {
          mmExec.status = 'failed';
          mmExec.durationMs = Date.now() - mmStart;
          mmExec.errorMessage = err instanceof Error ? err.message : 'Mastermind failed';
          await mmExec.save();
          emitEventUpdate(options.eventId, 'agent:failed', {
            executionId: mmExec._id.toString(),
            agentType: 'mastermind',
            error: mmExec.errorMessage,
          });
          throw err;
        }
      }

      const workhorseInput = {
        eventConstraints: {
          name: event.name,
          category: event.category,
          date: event.date.toISOString().split('T')[0],
          startTime: event.startTime,
          endTime: event.endTime,
          durationHours: event.durationHours,
          location: event.location,
          isOutdoor: event.isOutdoor,
          guestCount: event.guestCount,
          totalBudget: event.budget,
          currency: event.currency,
          emergencyReservePercent: event.requirements?.emergencyReservePercent ?? 10,
          budgetPriorities: event.requirements?.budgetPriorities ?? [],
        },
        mastermindPlan: mastermindOutput,
        correctionFeedback: workhorseFeedback,
      };

      const whExec = await createAndEmitExecution({
        eventId: options.eventId,
        runId,
        agentType: 'workhorse',
        status: 'executing',
        input: workhorseInput,
        cycleNumber: cycle,
        retryCount: cycle - 1,
        parentExecutionId: lastExecId,
      });

      const whStart = Date.now();
      try {
        workhorseOutput = await runWorkhorseAgent(workhorseInput, options.transport);
        whExec.output = workhorseOutput;
        whExec.durationMs = Date.now() - whStart;
        whExec.status = 'completed';
        await whExec.save();
        lastExecId = whExec._id as Types.ObjectId;

        emitEventUpdate(options.eventId, 'agent:completed', {
          executionId: whExec._id.toString(),
          agentType: 'workhorse',
          status: 'completed',
          durationMs: whExec.durationMs,
          cycleNumber: cycle,
          summary: workhorseOutput.executionSummary,
        });
      } catch (err) {
        whExec.status = 'failed';
        whExec.durationMs = Date.now() - whStart;
        whExec.errorMessage = err instanceof Error ? err.message : 'Workhorse failed';
        await whExec.save();
        emitEventUpdate(options.eventId, 'agent:failed', {
          executionId: whExec._id.toString(),
          agentType: 'workhorse',
          error: whExec.errorMessage,
        });
        throw err;
      }

      const activities = buildScheduleActivities(event.date, workhorseOutput.schedule);
      const deterministicAudit = runDeterministicAudit({
        tasks: mastermindOutput.tasks,
        activities,
        budgetAllocations: workhorseOutput.budgetAllocations,
        totalBudget: event.budget,
        emergencyReservePercent: event.requirements?.emergencyReservePercent ?? 10,
        eventStartTime: event.startTime,
        eventEndTime: event.endTime,
      });

      const daInput = {
        eventConstraints: {
          name: event.name,
          category: event.category,
          date: event.date.toISOString().split('T')[0],
          startTime: event.startTime,
          endTime: event.endTime,
          location: event.location,
          isOutdoor: event.isOutdoor,
          guestCount: event.guestCount,
          totalBudget: event.budget,
          currency: event.currency,
          emergencyReservePercent: event.requirements?.emergencyReservePercent ?? 10,
        },
        mastermindPlan: mastermindOutput,
        workhorsePlan: workhorseOutput,
        deterministicAudit,
        cycleNumber: cycle,
      };

      const daExec = await createAndEmitExecution({
        eventId: options.eventId,
        runId,
        agentType: 'devils_advocate',
        status: 'reviewing',
        input: daInput,
        cycleNumber: cycle,
        retryCount: cycle - 1,
        parentExecutionId: lastExecId,
      });

      const daStart = Date.now();
      try {
        devilsOutput = await runDevilsAdvocateAgent(daInput, options.transport);

        if (!deterministicAudit.passed && devilsOutput.validationStatus === 'approved') {
          devilsOutput.validationStatus = 'changes_requested';
          devilsOutput.overallSeverity = 'high';
          const detIssues = [
            ...deterministicAudit.taskGraphIssues,
            ...deterministicAudit.budgetIssues,
            ...deterministicAudit.scheduleConflicts.map((c) => c.reason),
          ];
          for (const msg of detIssues) {
            devilsOutput.issues.push({
              severity: 'high',
              description: msg,
              affectedTasks: [],
              recommendedCorrection: `Resolve deterministic constraint violation: ${msg}`,
              responsibleAgent:
                deterministicAudit.taskGraphIssues.length > 0 ? 'mastermind' : 'workhorse',
              revalidationRequired: true,
            });
          }
        }

        daExec.output = devilsOutput;
        daExec.durationMs = Date.now() - daStart;
        daExec.validationFindings = deterministicAudit;
        daExec.status = 'completed';
        await daExec.save();
        lastExecId = daExec._id as Types.ObjectId;

        emitEventUpdate(options.eventId, 'agent:completed', {
          executionId: daExec._id.toString(),
          agentType: 'devils_advocate',
          status: 'completed',
          durationMs: daExec.durationMs,
          cycleNumber: cycle,
          validationStatus: devilsOutput.validationStatus,
          summary: devilsOutput.auditSummary,
        });
      } catch (err) {
        daExec.status = 'failed';
        daExec.durationMs = Date.now() - daStart;
        daExec.errorMessage = err instanceof Error ? err.message : "Devil's Advocate failed";
        await daExec.save();
        emitEventUpdate(options.eventId, 'agent:failed', {
          executionId: daExec._id.toString(),
          agentType: 'devils_advocate',
          error: daExec.errorMessage,
        });
        throw err;
      }

      if (deterministicAudit.passed && devilsOutput.validationStatus === 'approved') {
        verified = true;
        break;
      }

      if (cycle < maxCycles) {
        const mmCorrections: string[] = [...deterministicAudit.taskGraphIssues];
        const whCorrections: string[] = [
          ...deterministicAudit.budgetIssues,
          ...deterministicAudit.scheduleConflicts.map((c) => c.reason),
        ];

        for (const issue of devilsOutput.issues) {
          const text = `[${issue.severity.toUpperCase()}] ${issue.description} -> Fix: ${issue.recommendedCorrection}`;
          if (issue.responsibleAgent === 'mastermind') {
            mmCorrections.push(text);
          } else {
            whCorrections.push(text);
          }
        }

        needsMastermind = mmCorrections.length > 0;
        mastermindFeedback = mmCorrections;
        workhorseFeedback = whCorrections.length > 0 ? whCorrections : [devilsOutput.auditSummary];

        const returnTarget: AgentType = needsMastermind ? 'mastermind' : 'workhorse';
        emitEventUpdate(options.eventId, 'agent:correction', {
          from: 'devils_advocate',
          to: returnTarget,
          reasons: needsMastermind ? mmCorrections : workhorseFeedback,
          cycleNumber: cycle,
          nextCycle: cycle + 1,
        });

        await logActivity({
          eventId: event._id,
          userId: options.userId,
          actor: "Devil's Advocate",
          action: 'CORRECTION_REQUESTED',
          details: `Cycle ${cycle} returned plan to ${returnTarget}: ${(needsMastermind ? mmCorrections : workhorseFeedback).slice(0, 2).join('; ')}`,
        });
      }
    }

    if (mastermindOutput && workhorseOutput) {
      await Task.deleteMany({ eventId: event._id, source: 'ai' });
      const taskDocs = mastermindOutput.tasks.map((t) => ({
        eventId: event._id,
        externalId: t.taskId,
        title: t.title,
        description: t.description,
        priority: t.priority,
        assignedRole: t.assignedRole,
        status: 'pending' as const,
        estimatedDurationMinutes: t.estimatedDurationMinutes,
        deadline: addDays(event.date, t.deadlineOffsetDays),
        dependencies: t.dependencies,
        resources: t.requiredResources,
        completionCriteria: t.completionCriteria,
        source: 'ai' as const,
      }));
      await Task.insertMany(taskDocs);

      const finalActivities = buildScheduleActivities(event.date, workhorseOutput.schedule);
      const finalAudit = runDeterministicAudit({
        tasks: mastermindOutput.tasks,
        activities: finalActivities,
        budgetAllocations: workhorseOutput.budgetAllocations,
        totalBudget: event.budget,
        emergencyReservePercent: event.requirements?.emergencyReservePercent ?? 10,
        eventStartTime: event.startTime,
        eventEndTime: event.endTime,
      });

      const executionChecklist =
        workhorseOutput.checklist && workhorseOutput.checklist.length > 0
          ? workhorseOutput.checklist
          : mastermindOutput.tasks.map((t, i) => ({
              stepId: `C${i + 1}`,
              taskRef: t.taskId,
              action: t.completionCriteria || t.title,
              ownerRole: t.assignedRole,
              completed: false,
            }));

      await Schedule.findOneAndUpdate(
        { eventId: event._id },
        {
          eventId: event._id,
          activities: finalActivities,
          conflicts: finalAudit.scheduleConflicts,
          executionChecklist,
          isValid: finalAudit.scheduleConflicts.length === 0,
          lastValidatedAt: new Date(),
        },
        { upsert: true, returnDocument: 'after' }
      );

      const existingBudget = await Budget.findOne({ eventId: event._id });
      const budgetCalc = validateBudgetAllocations(
        workhorseOutput.budgetAllocations,
        event.budget,
        event.requirements?.emergencyReservePercent ?? 10
      );

      const mergedCategories = budgetCalc.normalizedCategories.map((cat) => {
        const prev = existingBudget?.categories.find((c) => c.category === cat.category);
        return {
          ...cat,
          actual: prev?.actual ?? 0,
        };
      });

      await Budget.findOneAndUpdate(
        { eventId: event._id },
        {
          eventId: event._id,
          currency: event.currency,
          totalBudget: event.budget,
          allocatedBudget: budgetCalc.totalAllocated,
          estimatedExpenses:
            Math.round(mergedCategories.reduce((s, c) => s + c.estimated, 0) * 100) / 100,
          actualExpenses: existingBudget?.actualExpenses ?? 0,
          emergencyReserve: budgetCalc.emergencyReserve,
          categories: mergedCategories,
          costOptimizations: workhorseOutput.costOptimizations,
        },
        { upsert: true, returnDocument: 'after' }
      );

      if (devilsOutput) {
        await Risk.deleteMany({ eventId: event._id, source: 'devils_advocate' });
        if (devilsOutput.risks.length > 0) {
          const createdRisks = await Risk.insertMany(
            devilsOutput.risks.map((r) => ({
              eventId: event._id,
              title: r.title,
              category: r.category,
              description: r.description,
              probability: r.probability,
              impact: r.impact,
              severity: r.severity,
              affectedTasks: r.affectedTasks,
              mitigation: r.mitigation,
              contingencyAction: r.contingencyAction,
              source: 'devils_advocate' as const,
              isAssumption: true,
              status: 'open' as const,
            }))
          );
          emitEventUpdate(options.eventId, 'risk:created', { count: createdRisks.length });
        }
      }
    }

    event.status = 'planned';
    event.verificationStatus = verified ? 'verified' : 'requires_manual_review';
    event.verificationSummary = verified
      ? `Verified by Devil's Advocate and deterministic backend checks in ${cyclesExecuted} cycle(s).`
      : `Completed ${cyclesExecuted} correction cycle(s) without passing all audit checks. Manual review required: ${devilsOutput?.auditSummary || 'Unresolved issues remain.'}`;
    event.lastOrchestrationAt = new Date();
    await event.save();

    emitEventUpdate(options.eventId, 'plan:updated', {
      eventId: options.eventId,
      verificationStatus: event.verificationStatus,
      verificationSummary: event.verificationSummary,
      cyclesExecuted,
    });
    emitEventUpdate(options.eventId, 'task:updated', { eventId: options.eventId });
    emitEventUpdate(options.eventId, 'budget:updated', { eventId: options.eventId });

    await logActivity({
      eventId: event._id,
      userId: options.userId,
      actor: 'Orchestration Engine',
      action: verified ? 'PLAN_VERIFIED' : 'PLAN_REQUIRES_MANUAL_REVIEW',
      details: event.verificationSummary,
    });

    return {
      runId,
      verified,
      verificationStatus: event.verificationStatus,
      verificationSummary: event.verificationSummary,
      cyclesExecuted,
      mastermindOutput,
      workhorseOutput,
      devilsOutput,
    };
  } catch (err) {
    event.status = 'draft';
    event.verificationStatus = 'unverified';
    event.verificationSummary = err instanceof Error ? err.message : 'Orchestration failed';
    await event.save();

    await logActivity({
      eventId: event._id,
      userId: options.userId,
      actor: 'Orchestration Engine',
      action: 'ORCHESTRATION_FAILED',
      details: event.verificationSummary,
    });

    throw err;
  }
}
