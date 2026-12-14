import { Router, Response, NextFunction } from 'express';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { orchestrationLimiter } from '../../middleware/rateLimiter.js';
import { optimizeVenueLayoutWithAI } from '../../agents/layoutOptimizer.js';
import { venueLayoutSchema } from '../../validators/schemas.js';
import { logActivity } from '../../utils/activityLogger.js';

const router = Router({ mergeParams: true });

router.post(
  '/layout/optimize',
  orchestrationLimiter,
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const event = req.eventDoc!;
      const hasBodyLayout =
        req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0;
      const currentLayout = hasBodyLayout
        ? venueLayoutSchema.parse(req.body)
        : event.venueLayout || { widthMeters: 30, depthMeters: 20, elements: [] };

      const result = await optimizeVenueLayoutWithAI(event, currentLayout);

      await logActivity({
        eventId: event._id,
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'LAYOUT_AI_OPTIMIZED',
        details: `Generated AI-optimized venue layout (${result.proposedLayout.widthMeters}m x ${result.proposedLayout.depthMeters}m, ${result.proposedLayout.elements.length} elements).`,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
