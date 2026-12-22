import mongoose from 'mongoose';
import { env } from './env.js';

let listenersRegistered = false;

const registerConnectionListeners = () => {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on('connected', () => {
    console.log('[database] MongoDB connected');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[database] MongoDB disconnected');
  });

  mongoose.connection.on('error', (error) => {
    console.error('[database] MongoDB connection error:', error.message);
  });

  listenersRegistered = true;
};

export const connectDatabase = async () => {
  if (!env.mongodbUri) {
    if (env.isProduction) {
      throw new Error('Cannot connect to MongoDB: MONGODB_URI is not defined.');
    }

    console.warn('[database] MONGODB_URI is not set. Skipping database connection in development mode.');
    return null;
  }

  registerConnectionListeners();

  mongoose.set('strictQuery', true);

  return mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 5000,
  });
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.connection.close();
};
