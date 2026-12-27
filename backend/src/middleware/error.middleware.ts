import { NextFunction, Request, Response } from 'express';
import { config } from '../config';

export interface AppError extends Error {
  statusCode?: number;
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const statusCode = err.statusCode ?? 500;
  const message = err.message || 'Internal Server Error';

  if (statusCode >= 500 && config.nodeEnv === 'development') {
    console.error(err);
  }

  res.status(statusCode).json({
    status: 'error',
    message,
  });
};
