import { Router } from 'express';
import {
  createUserHandler,
  deleteUserHandler,
  getUserByIdHandler,
  getUsersHandler,
  updateUserHandler,
} from '../controllers/users.controller';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/users', requireAuth, requireRole([Role.ADMIN]), getUsersHandler);
router.get('/users/:id', requireAuth, getUserByIdHandler);
router.post('/users', requireAuth, requireRole([Role.ADMIN]), createUserHandler);
router.put('/users/:id', requireAuth, updateUserHandler);
router.delete('/users/:id', requireAuth, requireRole([Role.ADMIN]), deleteUserHandler);

export default router;
