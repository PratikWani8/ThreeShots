import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Event, IEvent } from '../models/Event.js';
import { AuthenticatedRequest } from './auth.js';

export interface EventScopedRequest extends AuthenticatedRequest {
  eventDoc?: IEvent;
}

export async function verifyEventOwnership(
  req: EventScopedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
      res.status(400).json({ error: 'Invalid event ID format' });
      return;
    }

    const event = await Event.findById(eventId);
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    // Strict ownership enforcement: users (including demo accounts) can only access their own events.
    if (event.ownerId.toString() !== req.user.id) {
      res.status(403).json({ error: 'Access denied: you do not own this event' });
      return;
    }

    req.eventDoc = event;
    next();
  } catch (err) {
    next(err);
  }
}
