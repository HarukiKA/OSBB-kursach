import { Router } from 'express';
import {
  getMyPayments,
  getPayments,
  postPayment,
} from '../controllers/payments.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Owner cabinet
router.get('/my', requireAuth, requireRole('owner'), getMyPayments);

// Staff panel
router.get('/', requireAuth, requireRole('staff'), getPayments);
router.post('/', requireAuth, requireRole('staff'), postPayment);

export default router;

