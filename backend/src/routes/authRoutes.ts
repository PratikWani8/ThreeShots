import { Router, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { logActivity } from '../utils/activityLogger.js';

const router = Router();

function signToken(user: { _id: { toString(): string }; role: string; email: string }): string {
  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

router.post('/register', authLimiter, async (req, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);
    const user = await User.create({
      name: data.name,
      email: data.email,
      password: hashedPassword,
      role: 'organizer',
      isDemo: false,
    });

    const token = signToken(user);
    await logActivity({
      userId: user._id,
      actor: user.name,
      action: 'USER_REGISTERED',
      details: `Registered organizer account (${user.email}).`,
    });

    res.status(201).json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        isDemo: user.isDemo,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, async (req, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email }).select('+password');
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(data.password, user.password);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signToken(user);
    await logActivity({
      userId: user._id,
      actor: user.name,
      action: 'USER_LOGIN',
      details: `${user.role} signed in${user.isDemo ? ' (Demo Account)' : ''}.`,
    });

    res.json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        isDemo: user.isDemo,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  if (req.user) {
    await logActivity({
      userId: req.user.id,
      actor: req.user.name,
      action: 'USER_LOGOUT',
      details: 'User signed out.',
    });
  }
  res.json({ message: 'Logged out successfully' });
});

router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

export default router;
