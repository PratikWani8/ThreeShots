import { Types } from 'mongoose';
import { ActivityLog } from '../models/ActivityLog.js';

export async function logActivity(params: {
  eventId?: Types.ObjectId | string | null;
  userId: Types.ObjectId | string;
  actor: string;
  action: string;
  details?: string;
}): Promise<void> {
  await ActivityLog.create({
    eventId: params.eventId || null,
    userId: params.userId,
    actor: params.actor,
    action: params.action,
    details: params.details || '',
    timestamp: new Date(),
  });
}
