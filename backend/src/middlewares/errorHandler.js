import { env } from '../config/env.js';

const normalizeError = (err) => {
  // Handle malformed JSON request bodies
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return {
      statusCode: 400,
      message: 'Invalid JSON payload in request body.',
      isOperational: true,
    };
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError' && err.errors) {
    const messages = Object.values(err.errors).map((item) => item.message);
    return {
      statusCode: 400,
      message: messages.join('; ') || 'Validation failed.',
      isOperational: true,
    };
  }

  // Handle Mongoose invalid ObjectId cast errors
  if (err.name === 'CastError') {
    return {
      statusCode: 400,
      message: `Invalid value for field "${err.path}".`,
      isOperational: true,
    };
  }

  // Handle MongoDB duplicate key errors
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    const fieldList = fields.length > 0 ? fields.join(', ') : 'field';
    return {
      statusCode: 409,
      message: `Duplicate value for ${fieldList}.`,
      isOperational: true,
    };
  }

  // Handle JWT verification errors
  if (err.name === 'JsonWebTokenError') {
    return {
      statusCode: 401,
      message: 'Invalid authentication token.',
      isOperational: true,
    };
  }

  if (err.name === 'TokenExpiredError') {
    return {
      statusCode: 401,
      message: 'Authentication token has expired.',
      isOperational: true,
    };
  }

  return {
    statusCode: err.statusCode || err.status || 500,
    message: err.message || 'Internal server error.',
    isOperational: Boolean(err.isOperational),
  };
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  const { statusCode, message, isOperational } = normalizeError(err);

  if (!isOperational || statusCode >= 500) {
    console.error('[error]', err);
  }

  const responseMessage =
    env.isProduction && !isOperational && statusCode >= 500
      ? 'Internal server error.'
      : message;

  const payload = {
    error: responseMessage,
  };

  if (!env.isProduction && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};
