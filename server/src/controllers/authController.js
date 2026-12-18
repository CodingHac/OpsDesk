const authService = require('../services/authService');
const { clearAuthCookie, setAuthCookie } = require('../utils/authCookie');
const { loginSchema, registerSchema } = require('../validators/authValidators');

function validationError(error) {
  const validation = new Error('Invalid request data');
  validation.statusCode = 400;
  validation.expose = true;
  return validation;
}

async function register(req, res, next) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return next(validationError(parsed.error));

  try {
    const { user, token } = await authService.register(parsed.data);
    setAuthCookie(res, token);
    return res.status(201).json({ status: 'success', user: user.toJSON() });
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return next(validationError(parsed.error));

  try {
    const { user, token } = await authService.login(parsed.data);
    setAuthCookie(res, token);
    return res.status(200).json({ status: 'success', user: user.toJSON() });
  } catch (error) {
    return next(error);
  }
}

function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({ status: 'success', message: 'Logged out' });
}

function me(req, res) {
  return res.status(200).json({ status: 'success', user: req.user.toJSON() });
}

module.exports = { login, logout, me, register };
