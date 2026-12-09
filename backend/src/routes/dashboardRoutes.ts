import { Router, Response, NextFunction } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { Event } from '../models/Event.js';
import { Task } from '../models/Task.js';
import { Budget } from '../models/Budget.js';
import { AgentExecution } from '../models/AgentExecution.js';
import { ActivityLog } from '../models/ActivityLog.js';

const router = Router();
router.use(authenticate);

router.get('/overview', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const now = new Date();

    const events = await Event.find({ ownerId: userId })
      .select('name category date guestCount budget currency status verificationStatus')
      .sort({ date: 1 })
      .lean();
    const eventIds = events.map((e) => e._id);

    const [pendingTasksCount, budgets, recentExecutions] = await Promise.all([
      Task.countDocuments({
        eventId: { $in: eventIds },
        status: { $in: ['pending', 'in_progress'] },
      }),
      Budget.find({ eventId: { $in: eventIds } })
        .select('allocatedBudget actualExpenses')
        .lean(),
      AgentExecution.find({ eventId: { $in: eventIds } })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('eventId agentType status durationMs cycleNumber createdAt')
        .lean(),
    ]);

    const totalEvents = events.length;
    const completedEvents = events.filter((e) => e.status === 'completed').length;
    const upcomingEvents = events.filter(
      (e) => e.status !== 'completed' && new Date(e.date) >= now
    ).length;

    const totalAllocated = budgets.reduce((s, b) => s + (b.allocatedBudget || 0), 0);
    const totalBudgetPool = events.reduce((s, e) => s + (e.budget || 0), 0);
    const totalActualExpenses = budgets.reduce((s, b) => s + (b.actualExpenses || 0), 0);
    const budgetUtilizationPercent =
      totalBudgetPool > 0 ? Math.round((totalAllocated / totalBudgetPool) * 100) : 0;

    const upcomingDeadlines = await Task.find({
      eventId: { $in: eventIds },
      status: { $ne: 'completed' },
      deadline: { $ne: null },
    })
      .sort({ deadline: 1 })
      .limit(6)
      .lean();

    const activeExecutions = recentExecutions.filter((ex) =>
      ['thinking', 'executing', 'reviewing'].includes(ex.status)
    );

    res.json({
      stats: {
        totalEvents,
        upcomingEvents,
        completedEvents,
        pendingTasks: pendingTasksCount,
        totalBudgetPool,
        totalAllocated,
        totalActualExpenses,
        budgetUtilizationPercent,
      },
      agentSystemStatus: {
        activeCount: activeExecutions.length,
        recentExecutions,
      },
      upcomingDeadlines,
      recentEvents: events.slice(0, 8),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/activity', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const logs = await ActivityLog.find({ userId: req.user!.id })
      .sort({ timestamp: -1 })
      .limit(25)
      .lean();
    res.json({ activity: logs });
  } catch (err) {
    next(err);
  }
});

export default router;
