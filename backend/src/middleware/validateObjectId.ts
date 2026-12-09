import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

export function validateObjectIdParam(...paramNames: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    for (const name of paramNames) {
      const raw = req.params[name];
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (!value || !mongoose.Types.ObjectId.isValid(value)) {
        res.status(400).json({ error: `Invalid ${name} format` });
        return;
      }
    }
    next();
  };
}
