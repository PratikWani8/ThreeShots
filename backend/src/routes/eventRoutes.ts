import { Router, Response, NextFunction } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { EventScopedRequest, verifyEventOwnership } from '../middleware/eventOwnership.js';
import { Event } from '../models/Event.js';
import { Task } from '../models/Task.js';
import { Schedule } from '../models/Schedule.js';
import { Budget, BUDGET_CATEGORIES } from '../models/Budget.js';
import { Risk } from '../models/Risk.js';
import { Vendor } from '../models/Vendor.js';
import { Guest } from '../models/Guest.js';
import { Simulation } from '../models/Simulation.js';
import { AgentExecution } from '../models/AgentExecution.js';
import { ActivityLog } from '../models/ActivityLog.js';
import {
  createEventSchema,
  eventListQuerySchema,
  updateEventSchema,
} from '../validators/schemas.js';
import { logActivity } from '../utils/activityLogger.js';
import { orchestrateEventPlan } from '../orchestration/orchestrator.js';
import { orchestrationLimiter } from '../middleware/rateLimiter.js';
import { getWeatherForecast } from '../services/weatherService.js';
import { emitEventUpdate } from '../sockets/socketServer.js';
import eventWorkspaceRoutes from './eventWorkspaceRoutes.js';

const router = Router();
router.use(authenticate);

// Create Event
router.post('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const data = createEventSchema.parse(req.body);
    const event = await Event.create({
      ...data,
      date: new Date(data.date),
      ownerId: req.user!.id,
      status: 'draft',
      verificationStatus: 'unverified',
    });

    // Initialize empty Budget & Schedule containers so workspace tabs always have persisted docs
    const reservePercent = data.requirements?.emergencyReservePercent ?? 10;
    const initialReserve = Math.round(data.budget * (reservePercent / 100));
    await Budget.create({
      eventId: event._id,
      currency: data.currency,
      totalBudget: data.budget,
      allocatedBudget: initialReserve,
      estimatedExpenses: 0,
      actualExpenses: 0,
      emergencyReserve: initialReserve,
      categories: BUDGET_CATEGORIES.map((category) => ({
        category,
        allocated: category === 'Emergency reserve' ? initialReserve : 0,
        estimated: 0,
        actual: 0,
        priceSource: 'user_provided',
        flexible: category !== 'Venue' && category !== 'Emergency reserve',
        notes: '',
      })),
    });

    await Schedule.create({
      eventId: event._id,
      activities: [],
      conflicts: [],
      isValid: true,
    });

    await logActivity({
      eventId: event._id,
      userId: req.user!.id,
      actor: req.user!.name,
      action: 'EVENT_CREATED',
      details: `Created event "${event.name}" (${event.category}).`,
    });

    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
});

// List Events (paginated, strictly owned by user)
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const query = eventListQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = { ownerId: req.user!.id };
    if (query.status) filter.status = query.status;

    const [events, total] = await Promise.all([
      Event.find(filter)
        .select(
          'name category date startTime endTime location guestCount budget currency status verificationStatus'
        )
        .sort({ date: 1, createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      Event.countDocuments(filter),
    ]);

    res.json({
      events,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Get Single Event
router.get('/:id', verifyEventOwnership, async (req: EventScopedRequest, res: Response) => {
  res.json({ event: req.eventDoc });
});

// Update Event
router.patch(
  '/:id',
  verifyEventOwnership,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const data = updateEventSchema.parse(req.body);
      const event = req.eventDoc!;

      const nextStart = data.startTime ?? event.startTime;
      const nextEnd = data.endTime ?? event.endTime;
      const [sh, sm] = nextStart.split(':').map(Number);
      const [eh, em] = nextEnd.split(':').map(Number);
      if (eh * 60 + em <= sh * 60 + sm) {
        res.status(400).json({ error: 'End time must be after start time' });
        return;
      }

      const coreConstraintChanged =
        (data.budget !== undefined && data.budget !== event.budget) ||
        (data.guestCount !== undefined && data.guestCount !== event.guestCount) ||
        (data.date !== undefined && new Date(data.date).getTime() !== event.date.getTime()) ||
        (data.startTime !== undefined && data.startTime !== event.startTime) ||
        (data.endTime !== undefined && data.endTime !== event.endTime) ||
        (data.isOutdoor !== undefined && data.isOutdoor !== event.isOutdoor);

      if (data.name !== undefined) event.name = data.name;
      if (data.category !== undefined) event.category = data.category;
      if (data.description !== undefined) event.description = data.description;
      if (data.date !== undefined) event.date = new Date(data.date);
      if (data.durationHours !== undefined) event.durationHours = data.durationHours;
      if (data.startTime !== undefined) event.startTime = data.startTime;
      if (data.endTime !== undefined) event.endTime = data.endTime;
      if (data.location !== undefined) event.location = data.location;
      if (data.isOutdoor !== undefined) event.isOutdoor = data.isOutdoor;
      if (data.guestCount !== undefined) event.guestCount = data.guestCount;
      if (data.budget !== undefined) event.budget = data.budget;
      if (data.currency !== undefined) event.currency = data.currency;
      if (data.style !== undefined) event.style = data.style;
      if (data.status !== undefined) event.status = data.status;
      if (data.requirements !== undefined) event.requirements = data.requirements;
      if (data.venueLayout !== undefined) event.venueLayout = data.venueLayout;

      if (coreConstraintChanged && event.verificationStatus === 'verified') {
        event.verificationStatus = 'requires_manual_review';
        event.verificationSummary =
          'Core event constraints changed after verification. Re-run AI planning or audit.';
      }

      await event.save();

      if (data.budget !== undefined) {
        await Budget.findOneAndUpdate({ eventId: event._id }, { totalBudget: data.budget });
      }

      await logActivity({
        eventId: event._id,
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'EVENT_UPDATED',
        details: `Updated settings for "${event.name}".`,
      });

      res.json({ event });
    } catch (err) {
      next(err);
    }
  }
);

// Delete Event (cascading cleanup)
router.delete(
  '/:id',
  verifyEventOwnership,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const eventId = req.eventDoc!._id;
      const eventName = req.eventDoc!.name;

      await Promise.all([
        Task.deleteMany({ eventId }),
        Schedule.deleteMany({ eventId }),
        Budget.deleteMany({ eventId }),
        Risk.deleteMany({ eventId }),
        Vendor.deleteMany({ eventId }),
        Guest.deleteMany({ eventId }),
        Simulation.deleteMany({ eventId }),
        AgentExecution.deleteMany({ eventId }),
        ActivityLog.deleteMany({ eventId }),
        Event.deleteOne({ _id: eventId }),
      ]);

      await logActivity({
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'EVENT_DELETED',
        details: `Deleted event "${eventName}".`,
      });

      res.json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// AI Orchestration Trigger
router.post(
  '/:id/plan',
  verifyEventOwnership,
  orchestrationLimiter,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await orchestrateEventPlan({
        eventId: req.eventDoc!._id.toString(),
        userId: req.user!.id,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// Agent Status Summary
router.get(
  '/:id/agents',
  verifyEventOwnership,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const executions = await AgentExecution.find({ eventId: req.eventDoc!._id })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();

      const latestByAgent = {
        mastermind: executions.find((e) => e.agentType === 'mastermind') || null,
        workhorse: executions.find((e) => e.agentType === 'workhorse') || null,
        devils_advocate: executions.find((e) => e.agentType === 'devils_advocate') || null,
      };

      res.json({
        verificationStatus: req.eventDoc!.verificationStatus,
        verificationSummary: req.eventDoc!.verificationSummary,
        latestByAgent,
        totalExecutions: executions.length,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Execution History
router.get(
  '/:id/executions',
  verifyEventOwnership,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const executions = await AgentExecution.find({ eventId: req.eventDoc!._id })
        .sort({ createdAt: -1 })
        .limit(60)
        .lean();
      res.json({ executions });
    } catch (err) {
      next(err);
    }
  }
);

// Verification Details
router.get(
  '/:id/verification',
  verifyEventOwnership,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const latestAudit = await AgentExecution.findOne({
        eventId: req.eventDoc!._id,
        agentType: 'devils_advocate',
      })
        .sort({ createdAt: -1 })
        .lean();

      res.json({
        verificationStatus: req.eventDoc!.verificationStatus,
        verificationSummary: req.eventDoc!.verificationSummary,
        lastOrchestrationAt: req.eventDoc!.lastOrchestrationAt,
        latestAudit,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Accept Manual Review (organizer/admin explicit sign-off)
router.post(
  '/:id/verification/accept',
  verifyEventOwnership,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const event = req.eventDoc!;
      if (event.verificationStatus !== 'requires_manual_review') {
        res.status(400).json({
          error: 'Only events requiring manual review can be manually approved.',
        });
        return;
      }

      event.verificationStatus = 'verified';
      event.verificationSummary = `Manually reviewed and approved by ${req.user!.name} on ${new Date().toISOString().split('T')[0]}.`;
      if (event.status === 'draft' || event.status === 'planning') {
        event.status = 'planned';
      }
      await event.save();

      await logActivity({
        eventId: event._id,
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'MANUAL_REVIEW_ACCEPTED',
        details: event.verificationSummary,
      });

      emitEventUpdate(event._id.toString(), 'plan:updated', {
        verificationStatus: event.verificationStatus,
        verificationSummary: event.verificationSummary,
      });

      res.json({ event });
    } catch (err) {
      next(err);
    }
  }
);

// Weather Contingency
router.get(
  '/:id/weather',
  verifyEventOwnership,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const event = req.eventDoc!;
      const forecast = await getWeatherForecast(event.location, event.date.toISOString());
      res.json({ isOutdoor: event.isOutdoor, forecast });
    } catch (err) {
      next(err);
    }
  }
);

// Mount workspace sub-routes under /:id
router.use('/:id', verifyEventOwnership, eventWorkspaceRoutes);

export default router;
