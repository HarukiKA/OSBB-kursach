import { Router } from 'express';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import {
  getApartments,
  getChargeTypes,
  getDebtors,
  getMyApartments,
  getMyCharges,
  getMyPayments,
  getPayments,
  postApartment,
  postGenerateCharges,
  postPayment,
} from '../controllers/finance.controller';

const router = Router();

// Public
router.get('/charge-types', getChargeTypes);

// Owner
router.get('/apartments/my', requireAuth, requireRole([Role.owner]), getMyApartments);
router.get('/charges/my', requireAuth, requireRole([Role.owner]), getMyCharges);
router.get('/payments/my', requireAuth, requireRole([Role.owner]), getMyPayments);

// Staff
router.get('/apartments', requireAuth, requireRole([Role.staff]), getApartments);
router.post('/apartments', requireAuth, requireRole([Role.staff]), postApartment);
router.get('/debtors', requireAuth, requireRole([Role.staff]), getDebtors);
router.post('/charges/generate', requireAuth, requireRole([Role.staff]), postGenerateCharges);
router.get('/payments', requireAuth, requireRole([Role.staff]), getPayments);
router.post('/payments', requireAuth, requireRole([Role.staff]), postPayment);

export default router;
