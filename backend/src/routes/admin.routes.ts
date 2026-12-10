import { Router } from 'express';
import {
  getAuditLog,
  getUsers,
  patchUser,
  postUser,
} from '../controllers/admin.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// All admin routes require authenticated admin user
router.use(requireAuth, requireRole('admin'));

router.get('/users', getUsers);
router.post('/users', postUser);
router.patch('/users/:id', patchUser);

router.get('/audit-logs', getAuditLog);

export default router;

