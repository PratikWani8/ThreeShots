import { Router, Response, NextFunction } from 'express';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { Schedule } from '../../models/Schedule.js';
import { checklistToggleSchema, scheduleUpdateSchema } from '../../validators/schemas.js';
import { validateSchedule } from '../../orchestration/deterministicValidator.js';
import { emitEventUpdate } from '../../sockets/socketServer.js';
import { logActivity } from '../../utils/activityLogger.js';

const router = Router({ mergeParams: true });

router.get('/schedule', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const schedule = await Schedule.findOne({ eventId: req.eventDoc!._id }).lean();
    if (!schedule) {
      const created = await Schedule.create({
        eventId: req.eventDoc!._id,
        activities: [],
        conflicts: [],
        executionChecklist: [],
        isValid: true,
      });
      res.json({ schedule: created });
      return;
    }
    res.json({ schedule });
  } catch (err) {
    next(err);
  }
});

router.patch('/schedule', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = scheduleUpdateSchema.parse(req.body);
    const event = req.eventDoc!;
    const conflicts = validateSchedule(data.activities, event.startTime, event.endTime);

    const schedule = await Schedule.findOneAndUpdate(
      { eventId: event._id },
      {
        eventId: event._id,
        activities: data.activities,
        conflicts,
        isValid: conflicts.length === 0,
        lastValidatedAt: new Date(),
      },
      { upsert: true, returnDocument: 'after' }
    );

    if (conflicts.length > 0 && event.verificationStatus === 'verified') {
      event.verificationStatus = 'requires_manual_review';
      event.verificationSummary = `Schedule edited with ${conflicts.length} deterministic conflict(s).`;
      await event.save();
    }

    emitEventUpdate(event._id.toString(), 'plan:updated', { scheduleUpdated: true });
    await logActivity({
      eventId: event._id,
      userId: req.user!.id,
      actor: req.user!.name,
      action: 'SCHEDULE_UPDATED',
      details: `Updated schedule (${data.activities.length} activities, ${conflicts.length} conflict(s)).`,
    });

    res.json({ schedule });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/checklist/:stepId',
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const { completed } = checklistToggleSchema.parse(req.body);
      const stepId = Array.isArray(req.params.stepId) ? req.params.stepId[0] : req.params.stepId;
      if (!stepId || !/^[A-Za-z0-9_-]{1,32}$/.test(stepId)) {
        res.status(400).json({ error: 'Invalid checklist stepId format' });
        return;
      }
      const schedule = await Schedule.findOne({ eventId: req.eventDoc!._id });
      if (!schedule) {
        res.status(404).json({ error: 'Schedule not found' });
        return;
      }

      const item = schedule.executionChecklist.find((c) => c.stepId === stepId);
      if (!item) {
        res.status(404).json({ error: 'Checklist step not found' });
        return;
      }

      item.completed = completed;
      await schedule.save();
      res.json({ checklist: schedule.executionChecklist });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/schedule/validate',
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const event = req.eventDoc!;
      const schedule = await Schedule.findOne({ eventId: event._id });
      if (!schedule) {
        res.status(404).json({ error: 'Schedule not found' });
        return;
      }

      const conflicts = validateSchedule(schedule.activities, event.startTime, event.endTime);
      schedule.conflicts = conflicts;
      schedule.isValid = conflicts.length === 0;
      schedule.lastValidatedAt = new Date();
      await schedule.save();

      res.json({
        isValid: schedule.isValid,
        conflicts,
        lastValidatedAt: schedule.lastValidatedAt,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
