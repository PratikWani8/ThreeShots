import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AuthPayload } from '../middleware/auth.js';
import { Event } from '../models/Event.js';
import { User } from '../models/User.js';
import { RevokedToken } from '../models/RevokedToken.js';
import { logger } from '../utils/logger.js';

let ioInstance: Server | null = null;

export interface AuthenticatedSocket extends Socket {
  data: {
    userId?: string;
    role?: string;
  };
}

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_URL.split(',').map((u) => u.trim()),
      credentials: true,
    },
  });

  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token =
        (typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : undefined) ||
        (socket.handshake.headers.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : undefined);

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as AuthPayload;

      if (payload.jti) {
        const revoked = await RevokedToken.exists({ jti: payload.jti });
        if (revoked) {
          return next(new Error('Session has been revoked'));
        }
      }

      const user = await User.findById(payload.userId).select('role').lean();
      if (!user) {
        return next(new Error('User account no longer exists'));
      }

      socket.data.userId = user._id.toString();
      socket.data.role = user.role;
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    socket.on(
      'join:event',
      async (eventId: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => {
        try {
          if (typeof eventId !== 'string' || !mongoose.Types.ObjectId.isValid(eventId)) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Invalid event ID' });
            return;
          }
          const event = await Event.findById(eventId).select('ownerId').lean();
          if (!event) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Event not found' });
            return;
          }
          if (event.ownerId.toString() !== socket.data.userId) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Access denied' });
            return;
          }
          await socket.join(`event:${eventId}`);
          if (typeof ack === 'function') ack({ ok: true });
        } catch {
          if (typeof ack === 'function') ack({ ok: false, error: 'Failed to join event room' });
        }
      }
    );

    socket.on('leave:event', async (eventId: unknown) => {
      if (typeof eventId === 'string' && mongoose.Types.ObjectId.isValid(eventId)) {
        await socket.leave(`event:${eventId}`);
      }
    });
  });

  ioInstance = io;
  logger.info('Socket.IO server initialized');
  return io;
}

export function emitEventUpdate(eventId: string, eventName: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`event:${eventId}`).emit(eventName, payload);
}

export function getIO(): Server | null {
  return ioInstance;
}
