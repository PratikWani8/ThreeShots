import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISimulationConstraints {
  guestCount: number;
  budget: number;
  date: string;
  durationHours: number;
  location: string;
  isOutdoor: boolean;
  cateringNotes: string;
  resourceNotes: string;
}

export interface ISimulation extends Document {
  eventId: Types.ObjectId;
  name: string;
  originalConstraints: ISimulationConstraints;
  modifiedConstraints: ISimulationConstraints;
  generatedPlan: {
    tasks: unknown[];
    schedule: unknown[];
    budgetCategories: unknown[];
    risks: unknown[];
    verificationStatus: string;
    auditSummary: string;
  } | null;
  comparison: {
    budgetDelta: number;
    guestDelta: number;
    perGuestBudgetOriginal: number;
    perGuestBudgetSimulated: number;
    feasible: boolean;
    warnings: string[];
    summary: string;
  } | null;
  status: 'running' | 'completed' | 'approved' | 'rejected' | 'failed';
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const simulationSchema = new Schema<ISimulation>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    originalConstraints: { type: Schema.Types.Mixed, required: true },
    modifiedConstraints: { type: Schema.Types.Mixed, required: true },
    generatedPlan: { type: Schema.Types.Mixed, default: null },
    comparison: { type: Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ['running', 'completed', 'approved', 'rejected', 'failed'],
      default: 'running',
      index: true,
    },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

simulationSchema.index({ eventId: 1, createdAt: -1 });

export const Simulation = mongoose.model<ISimulation>('Simulation', simulationSchema);
