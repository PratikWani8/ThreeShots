import { Router, Response, NextFunction } from 'express';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { validateObjectIdParam } from '../../middleware/validateObjectId.js';
import { Risk } from '../../models/Risk.js';
import { riskListQuerySchema, riskUpdateSchema } from '../../validators/schemas.js';

const router = Router({ mergeParams: true });

router.get('/risks', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const query = riskListQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = { eventId: req.eventDoc!._id };
    if (query.severity) filter.severity = query.severity;
    if (query.status) filter.status = query.status;

    const risks = await Risk.find(filter).sort({ impact: -1, probability: -1 }).lean();
    res.json({ risks });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/risks/:riskId',
  validateObjectIdParam('riskId'),
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const data = riskUpdateSchema.parse(req.body);
      const risk = await Risk.findOneAndUpdate(
        { _id: req.params.riskId, eventId: req.eventDoc!._id },
        data,
        { returnDocument: 'after' }
      );
      if (!risk) {
        res.status(404).json({ error: 'Risk not found' });
        return;
      }
      res.json({ risk });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
