import { Router } from 'express';
import {
  createPaymentHandler,
  createTariffHandler,
  getPaymentByIdHandler,
  getPaymentsHandler,
  getTariffsHandler,
  updatePaymentHandler,
  updateTariffHandler,
} from '../controllers/payments.controller';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/payments', requireAuth, getPaymentsHandler);
router.get('/payments/:id', requireAuth, getPaymentByIdHandler);
router.post('/payments', requireAuth, createPaymentHandler);
router.put('/payments/:id', requireAuth, updatePaymentHandler);

router.get('/tariffs', requireAuth, getTariffsHandler);
router.post('/tariffs', requireAuth, requireRole([Role.ADMIN]), createTariffHandler);
router.put('/tariffs/:id', requireAuth, requireRole([Role.ADMIN]), updateTariffHandler);

export default router;
