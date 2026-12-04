import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/user.js';

const MIN_PASSWORD_LENGTH = 8;
const INVALID_CREDENTIALS = 'Invalid email or password';

const sendError = (
  res: Response,
  statusCode: number,
  message: string,
): void => {
  res.status(statusCode).json({
    success: false,
    data: null,
    error: { message },
  });
};

// Only accept non-empty strings, so objects like { "$gt": "" } can't reach Mongo queries.
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

export const getCurrentUser = (req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    data: {
      userId: 'user_001',
      email: 'user@example.com',
      name: 'John Doe',
      createdAt: '2026-01-01T00:00:00Z',
    },
    error: null,
  });
};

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
    sendError(res, 400, 'Email, password, and name are required');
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
      data: {
        userId: user._id.toString(),
        email: user.email,
        name: user.name,
      },
      error: null,
    });
  } catch (err) {
    // 11000 = MongoDB duplicate key error (unique index on email).
    if ((err as { code?: number }).code === 11000) {
      sendError(res, 409, 'A user with this email already exists');
      return;
    }
    throw err;
  }
};

// POST /auth/login → 200
export const loginUser = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body ?? {};

  if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
    sendError(res, 400, 'Email and password are required');
    return;
  }

  const user = await User.findOne({ email });
  if (!user) {
    sendError(res, 401, INVALID_CREDENTIALS);
    return;
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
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
      user: {
        userId: user._id.toString(),
        email: user.email,
        name: user.name,
      },
    },
    error: null,
  });
};
