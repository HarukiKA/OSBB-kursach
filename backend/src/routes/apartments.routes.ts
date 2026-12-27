import { Router } from 'express';
import {
  bindApartmentResidentsHandler,
  createApartmentHandler,
  getApartmentByIdHandler,
  getApartmentsHandler,
  updateApartmentHandler,
} from '../controllers/apartments.controller';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/apartments', requireAuth, getApartmentsHandler);
router.get('/apartments/:id', requireAuth, getApartmentByIdHandler);
router.post('/apartments', requireAuth, requireRole([Role.ADMIN]), createApartmentHandler);
router.put('/apartments/:id', requireAuth, requireRole([Role.ADMIN]), updateApartmentHandler);
router.put(
  '/apartments/:id/residents',
  requireAuth,
  requireRole([Role.ADMIN]),
  bindApartmentResidentsHandler,
);

export default router;
