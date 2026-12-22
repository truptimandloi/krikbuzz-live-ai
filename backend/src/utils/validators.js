import { AppError } from './AppError.js';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72; // bcrypt silently truncates input beyond 72 bytes
const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 100;

export const normalizeEmail = (email) =>
  typeof email === 'string' ? email.trim().toLowerCase() : '';

export const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Password is required.';
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  }

  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_LENGTH) {
    return `Password must not exceed ${PASSWORD_MAX_LENGTH} bytes.`;
  }

  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one uppercase letter, one lowercase letter, and one number.';
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include at least one special character.';
  }

  return null;
};

export const validateSignupInput = (body = {}) => {
  const { name, email, password } = body;

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = normalizeEmail(email);

  if (!trimmedName) {
    throw new AppError('Name is required.', 400);
  }

  if (trimmedName.length < NAME_MIN_LENGTH || trimmedName.length > NAME_MAX_LENGTH) {
    throw new AppError(
      `Name must be between ${NAME_MIN_LENGTH} and ${NAME_MAX_LENGTH} characters.`,
      400
    );
  }

  if (!normalizedEmail) {
    throw new AppError('Email is required.', 400);
  }

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError('Please provide a valid email address.', 400);
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    throw new AppError(passwordError, 400);
  }

  return {
    name: trimmedName,
    email: normalizedEmail,
    password,
  };
};

export const validateLoginInput = (body = {}) => {
  const { email, password } = body;
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    throw new AppError('Email is required.', 400);
  }

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError('Please provide a valid email address.', 400);
  }

  if (typeof password !== 'string' || password.length === 0) {
    throw new AppError('Password is required.', 400);
  }

  return {
    email: normalizedEmail,
    password,
  };
};
