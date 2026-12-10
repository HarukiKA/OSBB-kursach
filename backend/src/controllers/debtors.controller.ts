import { Request, Response } from 'express';
import { listDebtors } from '../services/debtors.service';

export const getDebtors = async (_req: Request, res: Response): Promise<void> => {
  const result = await listDebtors();
  res.status(200).json(result);
};

