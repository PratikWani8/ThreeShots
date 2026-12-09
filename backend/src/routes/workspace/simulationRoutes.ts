import { Router, Response, NextFunction } from 'express';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { validateObjectIdParam } from '../../middleware/validateObjectId.js';
import { Simulation } from '../../models/Simulation.js';
import { Budget } from '../../models/Budget.js';
import { Schedule } from '../../models/Schedule.js';
import {
  scheduleUpdateSchema,
  simulationBudgetCategorySchema,
  simulationCreateSchema,
} from '../../validators/schemas.js';
import { validateSchedule } from '../../orchestration/deterministicValidator.js';
import { runSimulationOrchestration } from '../../orchestration/simulationOrchestrator.js';
import { emitEventUpdate } from '../../sockets/socketServer.js';
import { logActivity } from '../../utils/activityLogger.js';

const router = Router({ mergeParams: true });

router.post('/simulations', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = simulationCreateSchema.parse(req.body);
    const event = req.eventDoc!;

    const sim = await Simulation.create({
      eventId: event._id,
      name: data.name,
      originalConstraints: {
        guestCount: event.guestCount,
        budget: event.budget,
        date: event.date.toISOString().split('T')[0],
        durationHours: event.durationHours,
        location: event.location,
        isOutdoor: event.isOutdoor,
        cateringNotes: event.requirements?.catering || '',
        resourceNotes: (event.requirements?.equipment || []).join(', '),
      },
      modifiedConstraints: {
        guestCount: data.guestCount,
        budget: data.budget,
        date: data.date,
        durationHours: data.durationHours,
        location: data.location,
        isOutdoor: data.isOutdoor,
        cateringNotes: data.cateringNotes,
        resourceNotes: data.resourceNotes,
      },
      status: 'running',
    });

    const completed = await runSimulationOrchestration({
      event,
      simulationId: sim._id.toString(),
      userId: req.user!.id,
    });

    res.status(201).json({ simulation: completed });
  } catch (err) {
    next(err);
  }
});

router.get('/simulations', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const simulations = await Simulation.find({ eventId: req.eventDoc!._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ simulations });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/simulations/:simulationId',
  validateObjectIdParam('simulationId'),
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const simulation = await Simulation.findOne({
        _id: req.params.simulationId,
        eventId: req.eventDoc!._id,
      }).lean();
      if (!simulation) {
        res.status(404).json({ error: 'Simulation not found' });
        return;
      }
      res.json({ simulation });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/simulations/:simulationId/apply',
  validateObjectIdParam('simulationId'),
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const event = req.eventDoc!;
      const sim = await Simulation.findOne({
        _id: req.params.simulationId,
        eventId: event._id,
      });
      if (!sim || !sim.generatedPlan) {
        res.status(404).json({ error: 'Completed simulation not found' });
        return;
      }
      if (sim.status !== 'completed') {
        res.status(409).json({
          error: `Simulation cannot be applied from status "${sim.status}". Only completed simulations can be applied once.`,
        });
        return;
      }

      const mc = sim.modifiedConstraints;
      event.guestCount = mc.guestCount;
      event.budget = mc.budget;
      event.date = new Date(mc.date);
      event.durationHours = mc.durationHours;
      event.location = mc.location;
      event.isOutdoor = mc.isOutdoor;
      if (mc.cateringNotes) {
        event.requirements.catering = mc.cateringNotes;
      }
      event.verificationStatus =
        sim.generatedPlan.verificationStatus === 'verified' ? 'verified' : 'requires_manual_review';
      event.verificationSummary = `Applied approved simulation "${sim.name}". ${sim.generatedPlan.auditSummary}`;
      await event.save();

      const budget = await Budget.findOne({ eventId: event._id });
      if (budget && Array.isArray(sim.generatedPlan.budgetCategories)) {
        budget.totalBudget = mc.budget;
        const cats = simulationBudgetCategorySchema
          .array()
          .parse(sim.generatedPlan.budgetCategories);
        for (const c of cats) {
          const existing = budget.categories.find((ec) => ec.category === c.category);
          if (existing) {
            existing.allocated = c.allocated;
            existing.estimated = c.estimated;
            existing.notes = c.notes || existing.notes;
          }
        }
        budget.allocatedBudget = budget.categories.reduce((s, c) => s + c.allocated, 0);
        budget.estimatedExpenses = budget.categories.reduce((s, c) => s + c.estimated, 0);
        const resCat = budget.categories.find((c) => c.category === 'Emergency reserve');
        budget.emergencyReserve = resCat?.allocated ?? 0;
        await budget.save();
      }

      if (Array.isArray(sim.generatedPlan.schedule)) {
        const parsedSchedule = scheduleUpdateSchema.parse({
          activities: sim.generatedPlan.schedule,
        });
        const conflicts = validateSchedule(
          parsedSchedule.activities,
          event.startTime,
          event.endTime
        );
        await Schedule.findOneAndUpdate(
          { eventId: event._id },
          {
            activities: parsedSchedule.activities,
            conflicts,
            isValid: conflicts.length === 0,
            lastValidatedAt: new Date(),
          },
          { upsert: true }
        );
      }

      sim.status = 'approved';
      await sim.save();

      emitEventUpdate(event._id.toString(), 'plan:updated', {
        appliedSimulationId: sim._id.toString(),
      });
      await logActivity({
        eventId: event._id,
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'SIMULATION_APPLIED',
        details: `Approved and applied simulation "${sim.name}" to event.`,
      });

      res.json({ event, simulation: sim });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
