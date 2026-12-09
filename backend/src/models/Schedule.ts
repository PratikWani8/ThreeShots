import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IScheduleActivity {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  assignedRole: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  dependencies: string[];
  exclusiveResources: string[];
  isPreparation: boolean;
}

export interface IScheduleConflict {
  activityAId: string;
  activityBId?: string;
  activityATitle: string;
  activityBTitle?: string;
  resource?: string;
  reason: string;
  severity: 'high' | 'critical';
}

export interface IChecklistItem {
  stepId: string;
  taskRef: string;
  action: string;
  ownerRole: string;
  completed: boolean;
}

export interface ISchedule extends Document {
  eventId: Types.ObjectId;
  activities: IScheduleActivity[];
  conflicts: IScheduleConflict[];
  executionChecklist: IChecklistItem[];
  isValid: boolean;
  lastValidatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const activitySchema = new Schema<IScheduleActivity>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    durationMinutes: { type: Number, required: true, min: 1 },
    assignedRole: { type: String, default: 'Coordinator' },
    priority: { type: String, enum: ['critical', 'high', 'medium', 'low'], default: 'medium' },
    dependencies: { type: [String], default: [] },
    exclusiveResources: { type: [String], default: [] },
    isPreparation: { type: Boolean, default: false },
  },
  { _id: false }
);

const conflictSchema = new Schema<IScheduleConflict>(
  {
    activityAId: { type: String, required: true },
    activityBId: { type: String },
    activityATitle: { type: String, required: true },
    activityBTitle: { type: String },
    resource: { type: String },
    reason: { type: String, required: true },
    severity: { type: String, enum: ['high', 'critical'], default: 'high' },
  },
  { _id: false }
);

const checklistItemSchema = new Schema<IChecklistItem>(
  {
    stepId: { type: String, required: true },
    taskRef: { type: String, default: '' },
    action: { type: String, required: true },
    ownerRole: { type: String, default: 'Coordinator' },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const scheduleSchema = new Schema<ISchedule>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      unique: true,
      index: true,
    },
    activities: { type: [activitySchema], default: [] },
    conflicts: { type: [conflictSchema], default: [] },
    executionChecklist: { type: [checklistItemSchema], default: [] },
    isValid: { type: Boolean, default: true },
    lastValidatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Schedule = mongoose.model<ISchedule>('Schedule', scheduleSchema);
