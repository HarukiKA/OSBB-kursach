import { Router } from 'express';
import { getDebtors } from '../controllers/debtors.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Staff panel
router.get('/', requireAuth, requireRole('staff'), getDebtors);

export default router;

