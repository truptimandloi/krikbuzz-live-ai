import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { verifyToken } from '../utils/jwt.js';

const formatAuthenticatedUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
});

export const protect = async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Missing Bearer token.', 401));
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    return next(new AppError('Authentication required. Missing Bearer token.', 401));
  }

  const decoded = verifyToken(token);

  if (!decoded || typeof decoded.sub !== 'string' || !mongoose.isValidObjectId(decoded.sub)) {
    return next(new AppError('Invalid authentication token.', 401));
  }

  const user = await User.findById(decoded.sub).select('name email role').lean();

  if (!user) {
    return next(new AppError('User associated with this token no longer exists.', 401));
  }

  req.user = formatAuthenticatedUser(user);
  return next();
};

export const adminOnly = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (req.user.role !== 'admin') {
    return next(new AppError('Forbidden. Admin access required.', 403));
  }

  return next();
};
