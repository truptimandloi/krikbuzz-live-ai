import { Router } from 'express';
import mongoose from 'mongoose';
import { adminCheck, getMe, login, signup } from '../controllers/authController.js';
import { adminOnly, protect } from '../middlewares/authMiddleware.js';
import { AppError } from '../utils/AppError.js';

const router = Router();

const requireDatabase = (_req, _res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return next(new AppError('Database is not connected. Please configure MONGODB_URI.', 503));
  }

  return next();
};

router.use(requireDatabase);

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', protect, getMe);
router.get('/admin-check', protect, adminOnly, adminCheck);

export default router;
