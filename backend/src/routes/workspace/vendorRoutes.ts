import { Router, Response, NextFunction } from 'express';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { validateObjectIdParam } from '../../middleware/validateObjectId.js';
import { Vendor } from '../../models/Vendor.js';
import { createVendorSchema } from '../../validators/schemas.js';

const router = Router({ mergeParams: true });

router.get('/vendors', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const vendors = await Vendor.find({ eventId: req.eventDoc!._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ vendors });
  } catch (err) {
    next(err);
  }
});

router.post('/vendors', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = createVendorSchema.parse(req.body);
    const vendor = await Vendor.create({
      eventId: req.eventDoc!._id,
      ...data,
      priceSource: 'user_provided',
    });
    res.status(201).json({ vendor });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/vendors/:vendorId',
  validateObjectIdParam('vendorId'),
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const data = createVendorSchema.partial().parse(req.body);
      const vendor = await Vendor.findOneAndUpdate(
        { _id: req.params.vendorId, eventId: req.eventDoc!._id },
        data,
        { returnDocument: 'after' }
      );
      if (!vendor) {
        res.status(404).json({ error: 'Vendor not found' });
        return;
      }
      res.json({ vendor });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/vendors/:vendorId',
  validateObjectIdParam('vendorId'),
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await Vendor.deleteOne({
        _id: req.params.vendorId,
        eventId: req.eventDoc!._id,
      });
      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'Vendor not found' });
        return;
      }
      res.json({ message: 'Vendor removed' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
