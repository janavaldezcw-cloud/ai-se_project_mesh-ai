import type { Response } from 'express';

// Every error response uses the same { success, data, error } shape.
export const sendError = (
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
export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
