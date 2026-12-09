import mongoose, { Schema, Document, Types } from 'mongoose';

export type EventCategory =
  | 'College festival'
  | 'Workshop'
  | 'Conference'
  | 'Birthday'
  | 'Wedding'
  | 'Corporate event'
  | 'Concert'
  | 'Community event'
  | 'Custom event';

export type EventStatus = 'draft' | 'planning' | 'planned' | 'active' | 'completed';
export type VerificationStatus =
  'unverified' | 'in_progress' | 'verified' | 'requires_manual_review';

export interface IVenueLayoutElement {
  id: string;
  type: 'stage' | 'seating' | 'entrance' | 'exit' | 'emergency_exit' | 'food_counter' | 'equipment';
  label: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  capacity?: number;
}

export interface IPostEventReport {
  actualAttendance: number;
  actualExpenses: number;
  completedTasksCount: number;
  delaysNotes: string;
  vendorPerformanceNotes: string;
  guestFeedbackSummary: string;
  incidentsNotes: string;
  overallRating: number;
  recommendations: string[];
  submittedAt: Date;
}

export interface IEvent extends Document {
  ownerId: Types.ObjectId;
  name: string;
  category: EventCategory;
  description: string;
  date: Date;
  durationHours: number;
  startTime: string;
  endTime: string;
  location: string;
  isOutdoor: boolean;
  guestCount: number;
  budget: number;
  currency: string;
  style?: string;
  requirements: {
    activities: string[];
    catering: string;
    venue: string;
    equipment: string[];
    special: string;
    budgetPriorities: string[];
    emergencyReservePercent: number;
  };
  status: EventStatus;
  verificationStatus: VerificationStatus;
  verificationSummary?: string;
  lastOrchestrationAt?: Date;
  venueLayout: {
    widthMeters: number;
    depthMeters: number;
    elements: IVenueLayoutElement[];
  };
  postEventReport?: IPostEventReport;
  createdAt: Date;
  updatedAt: Date;
}

const venueElementSchema = new Schema<IVenueLayoutElement>(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['stage', 'seating', 'entrance', 'exit', 'emergency_exit', 'food_counter', 'equipment'],
      required: true,
    },
    label: { type: String, required: true },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true, min: 1 },
    depth: { type: Number, required: true, min: 1 },
    capacity: { type: Number, min: 0 },
  },
  { _id: false }
);

const eventSchema = new Schema<IEvent>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    category: {
      type: String,
      enum: [
        'College festival',
        'Workshop',
        'Conference',
        'Birthday',
        'Wedding',
        'Corporate event',
        'Concert',
        'Community event',
        'Custom event',
      ],
      required: true,
    },
    description: { type: String, required: true, maxlength: 4000 },
    date: { type: Date, required: true, index: true },
    durationHours: { type: Number, required: true, min: 0.5, max: 168, default: 6 },
    startTime: { type: String, required: true, default: '09:00' },
    endTime: { type: String, required: true, default: '18:00' },
    location: { type: String, required: true, trim: true, maxlength: 300 },
    isOutdoor: { type: Boolean, default: false },
    guestCount: { type: Number, required: true, min: 1, max: 1000000 },
    budget: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'INR', uppercase: true, maxlength: 6 },
    style: { type: String, trim: true, maxlength: 120 },
    requirements: {
      activities: { type: [String], default: [] },
      catering: { type: String, default: '' },
      venue: { type: String, default: '' },
      equipment: { type: [String], default: [] },
      special: { type: String, default: '' },
      budgetPriorities: { type: [String], default: [] },
      emergencyReservePercent: { type: Number, default: 10, min: 0, max: 50 },
    },
    status: {
      type: String,
      enum: ['draft', 'planning', 'planned', 'active', 'completed'],
      default: 'draft',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['unverified', 'in_progress', 'verified', 'requires_manual_review'],
      default: 'unverified',
      index: true,
    },
    verificationSummary: { type: String },
    lastOrchestrationAt: { type: Date },
    venueLayout: {
      widthMeters: { type: Number, default: 30, min: 5, max: 300 },
      depthMeters: { type: Number, default: 20, min: 5, max: 300 },
      elements: {
        type: [venueElementSchema],
        default: [
          { id: 'el-stage', type: 'stage', label: 'Main Stage', x: 15, y: 3, width: 8, depth: 4 },
          {
            id: 'el-seating',
            type: 'seating',
            label: 'Primary Seating',
            x: 15,
            y: 10,
            width: 14,
            depth: 7,
            capacity: 150,
          },
          {
            id: 'el-entrance',
            type: 'entrance',
            label: 'Main Entrance',
            x: 15,
            y: 19,
            width: 4,
            depth: 1.5,
          },
          {
            id: 'el-exit-em',
            type: 'emergency_exit',
            label: 'Emergency Exit A',
            x: 1,
            y: 10,
            width: 2,
            depth: 2,
          },
          {
            id: 'el-food',
            type: 'food_counter',
            label: 'Catering Counter',
            x: 26,
            y: 10,
            width: 3,
            depth: 6,
          },
          {
            id: 'el-equip',
            type: 'equipment',
            label: 'AV Control Desk',
            x: 5,
            y: 15,
            width: 3,
            depth: 2,
          },
        ],
      },
    },
    postEventReport: {
      actualAttendance: Number,
      actualExpenses: Number,
      completedTasksCount: Number,
      delaysNotes: String,
      vendorPerformanceNotes: String,
      guestFeedbackSummary: String,
      incidentsNotes: String,
      overallRating: { type: Number, min: 1, max: 5 },
      recommendations: [String],
      submittedAt: Date,
    },
  },
  { timestamps: true }
);

eventSchema.index({ ownerId: 1, date: 1 });
eventSchema.index({ ownerId: 1, status: 1 });

export const Event = mongoose.model<IEvent>('Event', eventSchema);
