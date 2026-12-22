import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const getJwtSecret = () => {
  if (!env.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server.', 500);
  }

  return env.jwtSecret;
};

export const signToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    {
      expiresIn: env.jwtExpiresIn,
      algorithm: 'HS256',
    }
  );

export const verifyToken = (token) =>
  jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
  });
