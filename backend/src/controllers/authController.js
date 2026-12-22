import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';
import { validateLoginInput, validateSignupInput } from '../utils/validators.js';

const formatUserResponse = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
});

export const signup = async (req, res) => {
  const { name, email, password } = validateSignupInput(req.body);

  const existingUser = await User.findOne({ email }).select('_id').lean();
  if (existingUser) {
    throw new AppError('Email is already registered.', 409);
  }

  // Always force role to "fan" to prevent privilege escalation via request body
  const user = await User.create({
    name,
    email,
    password,
    role: 'fan',
  });

  const token = signToken(user);

  res.status(201).json({
    token,
    user: formatUserResponse(user),
  });
};

export const login = async (req, res) => {
  const { email, password } = validateLoginInput(req.body);

  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user);

  res.status(200).json({
    token,
    user: formatUserResponse(user),
  });
};

export const getMe = async (req, res) => {
  res.status(200).json({
    user: req.user,
  });
};

export const adminCheck = async (req, res) => {
  res.status(200).json({
    message: 'Admin access verified.',
    user: req.user,
  });
};
