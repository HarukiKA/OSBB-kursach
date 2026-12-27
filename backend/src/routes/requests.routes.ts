import { Router } from 'express';
import {
  createRequestHandler,
  getRequestByIdHandler,
  getRequestsHandler,
  updateRequestHandler,
  updateRequestStatusHandler,
} from '../controllers/requests.controller';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/requests', requireAuth, getRequestsHandler);
router.get('/requests/:id', requireAuth, getRequestByIdHandler);
router.post('/requests', requireAuth, createRequestHandler);
router.put('/requests/:id', requireAuth, updateRequestHandler);
router.put(
  '/requests/:id/status',
  requireAuth,
  requireRole([Role.ADMIN]),
  updateRequestStatusHandler,
);
router.patch(
  '/requests/:id/status',
  requireAuth,
  requireRole([Role.ADMIN]),
  updateRequestStatusHandler,
);

export default router;
