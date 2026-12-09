import mongoose, { Schema, Document, Types } from 'mongoose';

export type TaskPriority = 'critical' | 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';

export interface ITask extends Document {
  eventId: Types.ObjectId;
  externalId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  assignedRole: string;
  status: TaskStatus;
  estimatedDurationMinutes: number;
  deadline?: Date | string;
  dependencies: string[];
  resources: string[];
  completionCriteria: string;
  source: 'ai' | 'manual';
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    externalId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '' },
    priority: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      default: 'medium',
      index: true,
    },
    assignedRole: { type: String, default: 'Event Coordinator' },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'blocked'],
      default: 'pending',
      index: true,
    },
    estimatedDurationMinutes: { type: Number, default: 60, min: 5 },
    deadline: { type: Schema.Types.Mixed },
    dependencies: { type: [String], default: [] },
    resources: { type: [String], default: [] },
    completionCriteria: { type: String, default: '' },
    source: { type: String, enum: ['ai', 'manual'], default: 'ai' },
  },
  { timestamps: true }
);

taskSchema.index({ eventId: 1, externalId: 1 });
taskSchema.index({ eventId: 1, status: 1, deadline: 1 });

export const Task = mongoose.model<ITask>('Task', taskSchema);
