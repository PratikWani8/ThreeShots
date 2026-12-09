import mongoose, { Schema, Document, Types } from 'mongoose';

export type VendorCategory =
  | 'Venues'
  | 'Catering'
  | 'Decorators'
  | 'Photographers'
  | 'Sound and lighting'
  | 'Transportation'
  | 'Equipment rentals';

export type VendorAvailability = 'available' | 'tentative' | 'unavailable' | 'unverified';

export interface IVendor extends Document {
  eventId: Types.ObjectId;
  name: string;
  category: VendorCategory;
  contact: {
    phone?: string;
    email?: string;
    person?: string;
  };
  quotedPrice: number;
  currency: string;
  availability: VendorAvailability;
  selected: boolean;
  notes: string;
  priceSource: 'user_provided' | 'verified_external';
  createdAt: Date;
  updatedAt: Date;
}

const vendorSchema = new Schema<IVendor>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: [
        'Venues',
        'Catering',
        'Decorators',
        'Photographers',
        'Sound and lighting',
        'Transportation',
        'Equipment rentals',
      ],
      required: true,
    },
    contact: {
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      person: { type: String, default: '' },
    },
    quotedPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    availability: {
      type: String,
      enum: ['available', 'tentative', 'unavailable', 'unverified'],
      default: 'unverified',
    },
    selected: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    priceSource: {
      type: String,
      enum: ['user_provided', 'verified_external'],
      default: 'user_provided',
    },
  },
  { timestamps: true }
);

vendorSchema.index({ eventId: 1, category: 1 });

export const Vendor = mongoose.model<IVendor>('Vendor', vendorSchema);
