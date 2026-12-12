import { Router } from 'express';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { getLogs, getUsers, patchUser } from '../controllers/admin.controller';

const router = Router();

router.get('/users', requireAuth, requireRole([Role.admin]), getUsers);
router.patch('/users/:id', requireAuth, requireRole([Role.admin]), patchUser);
router.get('/audit-logs', requireAuth, requireRole([Role.admin]), getLogs);

export default router;
