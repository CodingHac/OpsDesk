const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config/env');

class AuthError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
    this.expose = true;
  }
}

function createToken(userId) {
  config.validateRuntimeConfig();
  return jwt.sign({ sub: userId.toString() }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

async function register({ name, email, password }) {
  try {
    const user = await User.create({ name, email, password, role: 'engineer' });
    return { user, token: createToken(user._id) };
  } catch (error) {
    if (error.code === 11000) {
      throw new AuthError('An account with this email already exists', 409);
    }
    throw error;
  }
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AuthError('Invalid email or password', 401);
  }
  return { user, token: createToken(user._id) };
}

async function createEngineer({ name, email, password }) {
  try {
    return await User.create({ name, email, password, role: 'engineer' });
  } catch (error) {
    if (error.code === 11000) {
      throw new AuthError('An account with this email already exists', 409);
    }
    throw error;
  }
}

async function listEngineers() {
  return User.find({ role: 'engineer' })
    .select('-password')
    .sort({ name: 1 });
}

module.exports = { AuthError, createEngineer, createToken, listEngineers, login, register };
