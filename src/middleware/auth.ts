import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { sendError } from '../utils/http.js';

export const auth = (req: Request, res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    sendError(res, 401, 'Authorization token required');
    return;
  }

  try {
    const token = header.split(' ')[1]!;
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as {
      userId: string;
    };
    req.user = { userId: payload.userId };
    next();
  } catch {
    sendError(res, 401, 'Invalid or expired token');
  }
};
