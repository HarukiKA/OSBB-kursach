import { Router } from 'express';
import authRoutes from './auth.routes';
import healthRoutes from './health.routes';
import paymentsRoutes from './payments.routes';
import pollsRoutes from './polls.routes';
import requestsRoutes from './requests.routes';
import tariffsRoutes from './tariffs.routes';

const router = Router();

router.use(healthRoutes);
router.use(authRoutes);

export default router;
