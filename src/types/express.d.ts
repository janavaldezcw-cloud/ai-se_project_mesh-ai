// Adds custom properties to Express's Request type.
// The auth middleware sets `req.user` after verifying the JWT, so
// controllers can read `req.user.userId` without TypeScript errors.
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
      };
    }
  }
}

export {};
