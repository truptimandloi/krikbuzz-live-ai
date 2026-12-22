import { Router } from 'express';
import authRoutes from './authRoutes.js';
import healthRoutes from './health.routes.js';
import matchRoutes from './matchRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/matches', matchRoutes);

export default router;
