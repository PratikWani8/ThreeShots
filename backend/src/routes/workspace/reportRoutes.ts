import { Router, Response, NextFunction } from 'express';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { Task } from '../../models/Task.js';
import { Schedule } from '../../models/Schedule.js';
import { Budget } from '../../models/Budget.js';
import { Risk } from '../../models/Risk.js';
import { Vendor } from '../../models/Vendor.js';
import { Guest } from '../../models/Guest.js';
import { AgentExecution } from '../../models/AgentExecution.js';
import { ActivityLog } from '../../models/ActivityLog.js';
import { postEventReportSchema } from '../../validators/schemas.js';
import { logActivity } from '../../utils/activityLogger.js';
import { getWeatherForecast } from '../../services/weatherService.js';

const router = Router({ mergeParams: true });

router.get('/reports', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const event = req.eventDoc!;
    const [tasks, schedule, budget, risks, vendors, guests, executions] = await Promise.all([
      Task.find({ eventId: event._id }).lean(),
      Schedule.findOne({ eventId: event._id }).lean(),
      Budget.findOne({ eventId: event._id }).lean(),
      Risk.find({ eventId: event._id }).lean(),
      Vendor.find({ eventId: event._id }).lean(),
      Guest.find({ eventId: event._id }).select('rsvpStatus checkInStatus').lean(),
      AgentExecution.find({ eventId: event._id })
        .select('agentType status durationMs cycleNumber retryCount createdAt')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const weather = event.isOutdoor
      ? await getWeatherForecast(event.location, event.date.toISOString())
      : null;

    res.json({
      generatedAt: new Date().toISOString(),
      event,
      tasks,
      schedule,
      budget,
      risks,
      vendors,
      guestSummary: {
        totalInvited: guests.length,
        confirmed: guests.filter((g) => g.rsvpStatus === 'confirmed').length,
        checkedIn: guests.filter((g) => g.checkInStatus === 'checked_in').length,
      },
      agentSummary: {
        totalExecutions: executions.length,
        cycles: executions.reduce((m, e) => Math.max(m, e.cycleNumber || 1), 0),
        executions,
      },
      weather,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/reports/generate',
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      await logActivity({
        eventId: req.eventDoc!._id,
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'REPORT_GENERATED',
        details: 'Generated comprehensive event verification report.',
      });
      res.json({ generatedAt: new Date().toISOString(), eventId: req.eventDoc!._id });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/post-event', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = postEventReportSchema.parse(req.body);
    const event = req.eventDoc!;
    const budget = await Budget.findOne({ eventId: event._id }).select('allocatedBudget').lean();

    const recommendations: string[] = [];
    if (data.actualExpenses > event.budget) {
      recommendations.push(
        `Actual expenses (${data.actualExpenses}) exceeded planned budget (${event.budget}) by ${data.actualExpenses - event.budget}. Increase contingency reserve for similar events.`
      );
    } else {
      recommendations.push('Budget discipline held within target allocation.');
    }

    if (data.actualAttendance < event.guestCount * 0.75) {
      recommendations.push(
        `Actual attendance (${data.actualAttendance}) was significantly below estimated (${event.guestCount}). Consider tiered RSVP reminders.`
      );
    } else if (data.actualAttendance > event.guestCount) {
      recommendations.push(
        `Attendance exceeded forecast by ${data.actualAttendance - event.guestCount}; buffer catering and seating by 10-15%.`
      );
    }

    if (data.delaysNotes.trim()) {
      recommendations.push(
        'Add 15-30 minute transition buffers between critical stage/vendor handoffs.'
      );
    }

    event.status = 'completed';
    event.postEventReport = {
      ...data,
      recommendations,
      submittedAt: new Date(),
    };
    await event.save();

    await logActivity({
      eventId: event._id,
      userId: req.user!.id,
      actor: req.user!.name,
      action: 'POST_EVENT_ANALYTICS_SAVED',
      details: `Submitted post-event report (Rating: ${data.overallRating}/5, Attendance: ${data.actualAttendance}).`,
    });

    res.json({
      event,
      comparison: {
        plannedBudget: event.budget,
        actualExpenses: data.actualExpenses,
        allocatedBudget: budget?.allocatedBudget ?? 0,
        estimatedGuests: event.guestCount,
        actualAttendance: data.actualAttendance,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/activity', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const activity = await ActivityLog.find({ eventId: req.eventDoc!._id })
      .sort({ timestamp: -1 })
      .limit(50)
      .lean();
    res.json({ activity });
  } catch (err) {
    next(err);
  }
});

export default router;
