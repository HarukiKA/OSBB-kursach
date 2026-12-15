import { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service';

export const getHealth = async (_req: Request, res: Response): Promise<void> => {
  const healthStatus = await getHealthStatus();
  const statusCode = healthStatus.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(healthStatus);
};
