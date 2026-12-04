import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/user.js';
import { isNonEmptyString, sendError } from '../utils/http.js';

const MIN_PASSWORD_LENGTH = 8;
const INVALID_CREDENTIALS = 'Invalid email or password';

// POST /auth/register → 201
export const registerUser = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { email, password, name } = req.body ?? {};

  if (
    !isNonEmptyString(email) ||
    !isNonEmptyString(password) ||
    !isNonEmptyString(name)
  ) {
    sendError(res, 400, 'email, password, and name are required');
    return;
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    sendError(
      res,
      400,
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    );
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const user = await User.create({ email, password: hashedPassword, name });
    res.status(201).json({
      success: true,
      data: { userId: user._id, email: user.email, name: user.name },
      error: null,
    });
  } catch (err: unknown) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      sendError(res, 409, 'Email already in use');
      return;
    }
    throw err;
  }
};

// POST /auth/login → 200
export const loginUser = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body ?? {};

  if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
    sendError(res, 400, 'email and password are required');
    return;
  }

  // Same message for "no such user" and "wrong password" so attackers
  // can't use this endpoint to discover which emails are registered.
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    sendError(res, 401, INVALID_CREDENTIALS);
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }

  const token = jwt.sign({ userId: user._id.toString() }, secret, {
    expiresIn: '7d',
  });

  res.status(200).json({
    success: true,
    data: {
      token,
      user: { userId: user._id, email: user.email, name: user.name },
    },
    error: null,
  });
};

// GET /auth/me → 200 (requires auth)
export const getCurrentUser = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = await User.findById(req.user!.userId, '-password');
  if (!user) {
    sendError(res, 404, 'User not found');
    return;
  }

  res.status(200).json({
    success: true,
    data: { userId: user._id, email: user.email, name: user.name },
    error: null,
  });
};
