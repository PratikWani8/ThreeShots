import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'admin' | 'organizer';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  isDemo: boolean;
  profileImage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'organizer'], default: 'organizer', index: true },
    isDemo: { type: Boolean, default: false },
    profileImage: { type: String },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', userSchema);
