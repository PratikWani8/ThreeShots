import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, IUser, UserRole } from '../models/User.js';
import { RevokedToken } from '../models/RevokedToken.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../utils/activityLogger.js';

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isDemo: boolean;
}

export function toAuthUserDTO(user: {
  _id: { toString(): string };
  name: string;
  email: string;
  role: UserRole;
  isDemo: boolean;
}): AuthUserDTO {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isDemo: user.isDemo,
  };
}

export function signAuthToken(user: {
  _id: { toString(): string };
  role: UserRole;
  email: string;
}): string {
  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
      email: user.email,
      jti: crypto.randomUUID(),
    },
    env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '24h' }
  );
}

export async function registerOrganizer(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUserDTO }> {
  const existing = await User.findOne({ email: params.email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const hashedPassword = await bcrypt.hash(params.password, 12);
  const user = await User.create({
    name: params.name,
    email: params.email,
    password: hashedPassword,
    role: 'organizer',
    isDemo: false,
  });

  const token = signAuthToken(user);
  await logActivity({
    userId: user._id,
    actor: user.name,
    action: 'USER_REGISTERED',
    details: `Registered organizer account (${user.email}).`,
  });

  return { token, user: toAuthUserDTO(user) };
}

export async function authenticateWithCredentials(params: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUserDTO }> {
  const user = (await User.findOne({ email: params.email }).select('+password')) as IUser | null;
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const valid = await bcrypt.compare(params.password, user.password);
  if (!valid) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signAuthToken(user);
  await logActivity({
    userId: user._id,
    actor: user.name,
    action: 'USER_LOGIN',
    details: `${user.role} signed in${user.isDemo ? ' (Demo Account)' : ''}.`,
  });

  return { token, user: toAuthUserDTO(user) };
}

export async function authenticateDemoRole(role: UserRole): Promise<{
  token: string;
  user: AuthUserDTO;
}> {
  if (!env.ENABLE_DEMO_LOGIN) {
    throw new AppError('Demo quick login is disabled in this environment', 403);
  }

  const email = role === 'admin' ? 'admin@threeshots.demo' : 'organizer@threeshots.demo';
  const password = role === 'admin' ? env.DEMO_ADMIN_PASSWORD : env.DEMO_ORGANIZER_PASSWORD;

  const user = (await User.findOne({ email, isDemo: true }).select('+password')) as IUser | null;
  if (!user) {
    throw new AppError('Demo account not seeded. Run npm run seed on the backend.', 404);
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    throw new AppError('Demo account credentials mismatch', 401);
  }

  const token = signAuthToken(user);
  await logActivity({
    userId: user._id,
    actor: user.name,
    action: 'USER_LOGIN',
    details: `${user.role} signed in (Demo Quick Login).`,
  });

  return { token, user: toAuthUserDTO(user) };
}

export async function revokeToken(jti?: string, exp?: number): Promise<void> {
  if (!jti) return;
  const expiresAt = exp ? new Date(exp * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  await RevokedToken.updateOne({ jti }, { $setOnInsert: { jti, expiresAt } }, { upsert: true });
}
