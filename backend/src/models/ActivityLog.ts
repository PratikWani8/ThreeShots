import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IActivityLog extends Document {
  eventId?: Types.ObjectId | null;
  userId: Types.ObjectId;
  actor: string;
  action: string;
  details: string;
  timestamp: Date;
}

const activityLogSchema = new Schema<IActivityLog>({
  eventId: { type: Schema.Types.ObjectId, ref: 'Event', default: null, index: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actor: { type: String, required: true },
  action: { type: String, required: true },
  details: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now, index: true },
});

activityLogSchema.index({ userId: 1, timestamp: -1 });

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', activityLogSchema);
