import { Router } from 'express';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { getRequests, patchRequest, postRequest } from '../controllers/request.controller';

const router = Router();

router.get('/requests', requireAuth, requireRole([Role.owner, Role.staff]), getRequests);
router.post('/requests', requireAuth, requireRole([Role.owner]), postRequest);
router.patch('/requests/:id', requireAuth, requireRole([Role.staff]), patchRequest);

export default router;
