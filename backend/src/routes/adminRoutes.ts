import { Router, Response, NextFunction } from 'express';
import { authenticate, AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/validateObjectId.js';
import { updateUserRoleSchema } from '../validators/schemas.js';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { AgentExecution } from '../models/AgentExecution.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { logActivity } from '../utils/activityLogger.js';

const router = Router();
router.use(authenticate);
router.use(requireRole('admin'));

router.get('/overview', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const [
      totalUsers,
      totalEvents,
      activeExecutions,
      completedExecutions,
      failedExecutions,
      agentBreakdown,
      recentActivity,
      users,
      eventsByStatus,
    ] = await Promise.all([
      User.countDocuments(),
      Event.countDocuments(),
      AgentExecution.countDocuments({ status: { $in: ['thinking', 'executing', 'reviewing'] } }),
      AgentExecution.countDocuments({ status: 'completed' }),
      AgentExecution.countDocuments({ status: 'failed' }),
      AgentExecution.aggregate([
        {
          $group: {
            _id: '$agentType',
            totalRuns: { $sum: 1 },
            avgDurationMs: { $avg: '$durationMs' },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] },
            },
          },
        },
      ]),
      ActivityLog.find().sort({ timestamp: -1 }).limit(30).lean(),
      User.find().sort({ createdAt: -1 }).select('name email role isDemo createdAt').lean(),
      Event.aggregate([
        {
          $group: {
            _id: '$verificationStatus',
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    res.json({
      stats: {
        totalUsers,
        totalEvents,
        activeExecutions,
        completedExecutions,
        failedExecutions,
      },
      agentBreakdown,
      eventsByStatus,
      recentActivity,
      users: users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        role: u.role,
        isDemo: u.isDemo,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/users/:userId/role',
  validateObjectIdParam('userId'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { role } = updateUserRoleSchema.parse(req.body);
      const targetUserId = Array.isArray(req.params.userId)
        ? req.params.userId[0]
        : req.params.userId;
      if (targetUserId === req.user!.id) {
        res.status(400).json({ error: 'Cannot change your own role' });
        return;
      }
      const updated = await User.findByIdAndUpdate(
        targetUserId,
        { role },
        { returnDocument: 'after' }
      ).select('name email role isDemo createdAt');
      if (!updated) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      await logActivity({
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'USER_ROLE_UPDATED',
        details: `Updated role for ${updated.email} to ${role}.`,
      });
      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
