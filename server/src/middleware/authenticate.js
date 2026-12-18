const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config/env');
const { cookieName } = require('../utils/authCookie');

async function authenticate(req, res, next) {
  const token = req.cookies?.[cookieName];
  if (!token || !config.jwtSecret) {
    return res.status(401).json({ status: 'error', message: 'Authentication required' });
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (_error) {
    return res.status(401).json({ status: 'error', message: 'Authentication required' });
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return res.status(401).json({ status: 'error', message: 'Authentication required' });
  }
  req.user = user;
  return next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ status: 'error', message: 'Forbidden' });
    }
    return next();
  };
}

module.exports = { authenticate, authorize };
