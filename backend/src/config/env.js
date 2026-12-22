import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_PORT = 5000;
const DEFAULT_DEV_CORS_ORIGIN = 'http://localhost:3000';
const DEFAULT_JWT_EXPIRES_IN = '7d';
const DEFAULT_SIMULATOR_INTERVAL_MS = 3000;

const parsePositiveInt = (value, fallback, label) => {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${label} value: "${value}". Must be a positive integer.`);
  }

  return parsed;
};

const parsePort = (value) => {
  if (!value) {
    return DEFAULT_PORT;
  }

  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT value: "${value}". Must be a number between 1 and 65535.`);
  }

  return parsed;
};

const parseCorsOrigins = (value, nodeEnv) => {
  const rawOrigins = value || (nodeEnv === 'production' ? '' : DEFAULT_DEV_CORS_ORIGIN);

  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  port: parsePort(process.env.PORT),
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN, nodeEnv),
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || DEFAULT_JWT_EXPIRES_IN,
  adminName: process.env.ADMIN_NAME?.trim() || 'Admin',
  adminEmail: process.env.ADMIN_EMAIL?.trim() || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  simulatorEnabled: process.env.SIMULATOR_ENABLED !== 'false',
  simulatorIntervalMs: parsePositiveInt(
    process.env.SIMULATOR_INTERVAL_MS,
    DEFAULT_SIMULATOR_INTERVAL_MS,
    'SIMULATOR_INTERVAL_MS'
  ),
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModerationModel:
    process.env.GEMINI_MODERATION_MODEL?.trim() || 'gemini-2.0-flash',
  geminiCommentaryModel:
    process.env.GEMINI_COMMENTARY_MODEL?.trim() || 'gemini-2.0-flash',
  geminiAskModel: process.env.GEMINI_ASK_MODEL?.trim() || 'gemini-2.0-flash',
  geminiTimeoutMs: parsePositiveInt(
    process.env.GEMINI_TIMEOUT_MS,
    4000,
    'GEMINI_TIMEOUT_MS'
  ),
});

export const validateEnv = () => {
  if (env.isProduction && !env.mongodbUri) {
    throw new Error('MONGODB_URI is required in production environment.');
  }

  if (env.isProduction && env.corsOrigins.length === 0) {
    throw new Error('CORS_ORIGIN is required in production environment.');
  }

  if (env.isProduction && !env.jwtSecret) {
    throw new Error('JWT_SECRET is required in production environment.');
  }

  if (!env.isProduction && !env.jwtSecret) {
    console.warn('[env] JWT_SECRET is not set. Authentication endpoints will fail until it is configured.');
  }
};
