import { addDays, format } from 'date-fns';
import { IEvent } from '../models/Event.js';
import { IScheduleActivity } from '../models/Schedule.js';
import { Simulation } from '../models/Simulation.js';
import { runMastermindAgent } from '../agents/mastermind.js';
import { runWorkhorseAgent } from '../agents/workhorse.js';
import { runDevilsAdvocateAgent } from '../agents/devilsAdvocate.js';
import { LLMTransport } from '../agents/groqClient.js';
import { runDeterministicAudit } from './deterministicValidator.js';
import { emitEventUpdate } from '../sockets/socketServer.js';
import { logActivity } from '../utils/activityLogger.js';
import { WorkhorseOutput } from '../validators/schemas.js';

export function buildScheduleActivities(
  eventDate: Date,
  rawSchedule: WorkhorseOutput['schedule']
): IScheduleActivity[] {
  return rawSchedule.map((item) => {
    const activityDate = addDays(eventDate, item.dayOffset || 0);
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      date: format(activityDate, 'yyyy-MM-dd'),
      startTime: item.startTime,
      endTime: item.endTime,
      durationMinutes: item.durationMinutes,
      assignedRole: item.assignedRole,
      priority: item.priority,
      dependencies: item.dependencies,
      exclusiveResources: item.exclusiveResources,
      isPreparation: item.isPreparation,
    };
  });
}

export async function runSimulationOrchestration(params: {
  event: IEvent;
  simulationId: string;
  userId: string;
  transport?: LLMTransport;
}) {
  const sim = await Simulation.findById(params.simulationId);
  if (!sim) throw new Error('Simulation not found');

  try {
    const mc = sim.modifiedConstraints;
    const mmOut = await runMastermindAgent(
      {
        event: {
          name: `${params.event.name} (Simulation: ${sim.name})`,
          category: params.event.category,
          description: `${params.event.description}\nCatering note: ${mc.cateringNotes}\nResource note: ${mc.resourceNotes}`,
          date: mc.date,
          durationHours: mc.durationHours,
          startTime: params.event.startTime,
          endTime: params.event.endTime,
          location: mc.location,
          isOutdoor: mc.isOutdoor,
          guestCount: mc.guestCount,
          budget: mc.budget,
          currency: params.event.currency,
          style: params.event.style,
          requirements: params.event.requirements,
        },
      },
      params.transport
    );

    const whOut = await runWorkhorseAgent(
      {
        eventConstraints: {
          name: params.event.name,
          category: params.event.category,
          date: mc.date,
          startTime: params.event.startTime,
          endTime: params.event.endTime,
          durationHours: mc.durationHours,
          location: mc.location,
          isOutdoor: mc.isOutdoor,
          guestCount: mc.guestCount,
          totalBudget: mc.budget,
          currency: params.event.currency,
          emergencyReservePercent: params.event.requirements?.emergencyReservePercent ?? 10,
          budgetPriorities: params.event.requirements?.budgetPriorities ?? [],
        },
        mastermindPlan: mmOut,
      },
      params.transport
    );

    const activities = buildScheduleActivities(new Date(mc.date), whOut.schedule);
    const detAudit = runDeterministicAudit({
      tasks: mmOut.tasks,
      activities,
      budgetAllocations: whOut.budgetAllocations,
      totalBudget: mc.budget,
      emergencyReservePercent: params.event.requirements?.emergencyReservePercent ?? 10,
      eventStartTime: params.event.startTime,
      eventEndTime: params.event.endTime,
    });

    const daOut = await runDevilsAdvocateAgent(
      {
        eventConstraints: {
          name: params.event.name,
          category: params.event.category,
          date: mc.date,
          startTime: params.event.startTime,
          endTime: params.event.endTime,
          location: mc.location,
          isOutdoor: mc.isOutdoor,
          guestCount: mc.guestCount,
          totalBudget: mc.budget,
          currency: params.event.currency,
          emergencyReservePercent: params.event.requirements?.emergencyReservePercent ?? 10,
        },
        mastermindPlan: mmOut,
        workhorsePlan: whOut,
        deterministicAudit: detAudit,
        cycleNumber: 1,
      },
      params.transport
    );

    const verified = detAudit.passed && daOut.validationStatus === 'approved';
    const orig = sim.originalConstraints;
    const perGuestOrig =
      orig.guestCount > 0 ? Math.round((orig.budget / orig.guestCount) * 100) / 100 : 0;
    const perGuestSim = mc.guestCount > 0 ? Math.round((mc.budget / mc.guestCount) * 100) / 100 : 0;

    const warnings = [
      ...detAudit.budgetIssues,
      ...detAudit.scheduleConflicts.map((c) => c.reason),
      ...daOut.issues.map((i) => i.description),
    ];

    sim.generatedPlan = {
      tasks: mmOut.tasks,
      schedule: activities,
      budgetCategories: whOut.budgetAllocations,
      risks: daOut.risks,
      verificationStatus: verified ? 'verified' : 'requires_manual_review',
      auditSummary: daOut.auditSummary,
    };

    sim.comparison = {
      budgetDelta: mc.budget - orig.budget,
      guestDelta: mc.guestCount - orig.guestCount,
      perGuestBudgetOriginal: perGuestOrig,
      perGuestBudgetSimulated: perGuestSim,
      feasible: verified,
      warnings,
      summary: `${verified ? 'Feasible' : 'Constrained'}: Budget delta ${mc.budget - orig.budget}, Guest delta ${mc.guestCount - orig.guestCount}. ${daOut.auditSummary}`,
    };
    sim.status = 'completed';
    await sim.save();

    emitEventUpdate(params.event._id.toString(), 'simulation:completed', {
      simulationId: sim._id.toString(),
      status: sim.status,
      feasible: sim.comparison.feasible,
    });

    await logActivity({
      eventId: params.event._id,
      userId: params.userId,
      actor: 'Simulation Lab',
      action: 'SIMULATION_COMPLETED',
      details: `Simulation "${sim.name}" completed (${sim.comparison.feasible ? 'Feasible' : 'Constrained'}).`,
    });

    return sim;
  } catch (err) {
    sim.status = 'failed';
    sim.errorMessage = err instanceof Error ? err.message : 'Simulation failed';
    await sim.save();
    throw err;
  }
}
