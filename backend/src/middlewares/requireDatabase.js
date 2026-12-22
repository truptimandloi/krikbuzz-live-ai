import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

export const requireDatabase = (_req, _res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return next(new AppError('Database is not connected. Please configure MONGODB_URI.', 503));
  }

  return next();
};
