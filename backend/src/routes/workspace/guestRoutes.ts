import { Router, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { validateObjectIdParam } from '../../middleware/validateObjectId.js';
import { Guest } from '../../models/Guest.js';
import { checkInSchema, createGuestSchema } from '../../validators/schemas.js';
import { logActivity } from '../../utils/activityLogger.js';

const router = Router({ mergeParams: true });

router.get('/guests', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const guests = await Guest.find({ eventId: req.eventDoc!._id }).sort({ createdAt: -1 }).lean();
    res.json({ guests });
  } catch (err) {
    next(err);
  }
});

router.post('/guests', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = createGuestSchema.parse(req.body);
    const existing = await Guest.findOne({ eventId: req.eventDoc!._id, email: data.email });
    if (existing) {
      res.status(409).json({ error: 'Guest with this email is already registered for this event' });
      return;
    }

    const invitationId = `TS-${req.eventDoc!._id.toString().slice(-5).toUpperCase()}-${crypto
      .randomBytes(4)
      .toString('hex')
      .toUpperCase()}`;

    const guest = await Guest.create({
      eventId: req.eventDoc!._id,
      ...data,
      invitationId,
    });
    res.status(201).json({ guest });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/guests/:guestId',
  validateObjectIdParam('guestId'),
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const data = createGuestSchema.partial().parse(req.body);
      const guest = await Guest.findOneAndUpdate(
        { _id: req.params.guestId, eventId: req.eventDoc!._id },
        data,
        { returnDocument: 'after' }
      );
      if (!guest) {
        res.status(404).json({ error: 'Guest not found' });
        return;
      }
      res.json({ guest });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/guests/check-in',
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const { invitationId } = checkInSchema.parse(req.body);
      const guest = await Guest.findOne({
        eventId: req.eventDoc!._id,
        invitationId: invitationId.trim(),
      });

      if (!guest) {
        res.status(404).json({ error: 'Invalid QR invitation ID for this event' });
        return;
      }

      if (guest.checkInStatus === 'checked_in') {
        res.status(409).json({
          error: `Duplicate check-in blocked: ${guest.name} already checked in at ${guest.checkedInAt?.toISOString()}`,
          guest,
        });
        return;
      }

      guest.checkInStatus = 'checked_in';
      guest.checkedInAt = new Date();
      if (guest.rsvpStatus === 'invited' || guest.rsvpStatus === 'pending') {
        guest.rsvpStatus = 'confirmed';
      }
      await guest.save();

      await logActivity({
        eventId: req.eventDoc!._id,
        userId: req.user!.id,
        actor: req.user!.name,
        action: 'GUEST_CHECKED_IN',
        details: `Checked in ${guest.name} (${guest.invitationId}).`,
      });

      res.json({ guest, message: `${guest.name} checked in successfully` });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
