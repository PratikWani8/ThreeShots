import mongoose, { Schema, Document, Types } from 'mongoose';

export type RiskCategory =
  | 'Financial'
  | 'Scheduling'
  | 'Vendor'
  | 'Weather'
  | 'Guest experience'
  | 'Logistics'
  | 'Safety'
  | 'Resource availability';

export type RiskSeverity = 'low' | 'medium' | 'high' | 'critical';
export type RiskStatus = 'open' | 'mitigated' | 'accepted' | 'resolved';

export interface IRisk extends Document {
  eventId: Types.ObjectId;
  title: string;
  category: RiskCategory;
  description: string;
  probability: number; // 1 to 5
  impact: number; // 1 to 5
  severity: RiskSeverity;
  affectedTasks: string[];
  mitigation: string;
  contingencyAction: string;
  source: 'devils_advocate' | 'weather' | 'deterministic' | 'manual';
  isAssumption: boolean;
  status: RiskStatus;
  createdAt: Date;
  updatedAt: Date;
}

const riskSchema = new Schema<IRisk>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: {
      type: String,
      enum: [
        'Financial',
        'Scheduling',
        'Vendor',
        'Weather',
        'Guest experience',
        'Logistics',
        'Safety',
        'Resource availability',
      ],
      required: true,
    },
    description: { type: String, required: true },
    probability: { type: Number, required: true, min: 1, max: 5, default: 3 },
    impact: { type: Number, required: true, min: 1, max: 5, default: 3 },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    affectedTasks: { type: [String], default: [] },
    mitigation: { type: String, default: '' },
    contingencyAction: { type: String, default: '' },
    source: {
      type: String,
      enum: ['devils_advocate', 'weather', 'deterministic', 'manual'],
      default: 'devils_advocate',
    },
    isAssumption: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['open', 'mitigated', 'accepted', 'resolved'],
      default: 'open',
      index: true,
    },
  },
  { timestamps: true }
);

riskSchema.index({ eventId: 1, severity: 1, status: 1 });

export const Risk = mongoose.model<IRisk>('Risk', riskSchema);
