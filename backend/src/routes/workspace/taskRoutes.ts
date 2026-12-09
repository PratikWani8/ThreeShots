import { Router, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { validateObjectIdParam } from '../../middleware/validateObjectId.js';
import { Task } from '../../models/Task.js';
import { createTaskSchema, updateTaskSchema } from '../../validators/schemas.js';
import { emitEventUpdate } from '../../sockets/socketServer.js';

const router = Router({ mergeParams: true });

router.get('/tasks', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const tasks = await Task.find({ eventId: req.eventDoc!._id }).sort({ createdAt: 1 }).lean();
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = createTaskSchema.parse(req.body);
    const task = await Task.create({
      eventId: req.eventDoc!._id,
      externalId: `M-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      ...data,
      deadline: data.deadline ? new Date(data.deadline) : undefined,
      source: 'manual',
    });

    emitEventUpdate(req.eventDoc!._id.toString(), 'task:updated', { task });
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/tasks/:taskId',
  validateObjectIdParam('taskId'),
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const data = updateTaskSchema.parse(req.body);
      const task = await Task.findOneAndUpdate(
        { _id: req.params.taskId, eventId: req.eventDoc!._id },
        {
          ...data,
          ...(data.deadline ? { deadline: new Date(data.deadline) } : {}),
        },
        { returnDocument: 'after' }
      );
      if (!task) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      emitEventUpdate(req.eventDoc!._id.toString(), 'task:updated', { task });
      res.json({ task });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
