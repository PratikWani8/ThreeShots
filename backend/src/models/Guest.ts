import mongoose, { Schema, Document, Types } from 'mongoose';

export type RsvpStatus = 'invited' | 'confirmed' | 'declined' | 'pending';
export type CheckInStatus = 'not_checked_in' | 'checked_in';

export interface IGuest extends Document {
  eventId: Types.ObjectId;
  name: string;
  email: string;
  group: string;
  rsvpStatus: RsvpStatus;
  dietaryRequirements: string;
  accessibilityRequirements: string;
  invitationId: string;
  checkInStatus: CheckInStatus;
  checkedInAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const guestSchema = new Schema<IGuest>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, required: true, trim: true, lowercase: true },
    group: { type: String, default: 'General', trim: true },
    rsvpStatus: {
      type: String,
      enum: ['invited', 'confirmed', 'declined', 'pending'],
      default: 'invited',
    },
    dietaryRequirements: { type: String, default: '' },
    accessibilityRequirements: { type: String, default: '' },
    invitationId: { type: String, required: true, unique: true, index: true },
    checkInStatus: {
      type: String,
      enum: ['not_checked_in', 'checked_in'],
      default: 'not_checked_in',
    },
    checkedInAt: { type: Date },
  },
  { timestamps: true }
);

guestSchema.index({ eventId: 1, email: 1 }, { unique: true });

export const Guest = mongoose.model<IGuest>('Guest', guestSchema);
