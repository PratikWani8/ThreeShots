import { Router, Response, NextFunction } from 'express';
import { demoLoginSchema, loginSchema, registerSchema } from '../validators/schemas.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { logActivity } from '../utils/activityLogger.js';
import {
  authenticateDemoRole,
  authenticateWithCredentials,
  registerOrganizer,
  revokeToken,
} from '../services/authService.js';

const router = Router();

router.post('/register', authLimiter, async (req, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);
    const result = await registerOrganizer(data);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, async (req, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);
    const result = await authenticateWithCredentials(data);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/demo-login', authLimiter, async (req, res: Response, next: NextFunction) => {
  try {
    const { role } = demoLoginSchema.parse(req.body);
    const result = await authenticateDemoRole(role);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/logout',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await revokeToken(req.tokenMeta?.jti, req.tokenMeta?.exp);
      if (req.user) {
        await logActivity({
          userId: req.user.id,
          actor: req.user.name,
          action: 'USER_LOGOUT',
          details: 'User signed out and token revoked.',
        });
      }
      res.json({ message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

export default router;
