const config = require('../config/env');

const cookieName = 'opsdesk_token';

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    path: '/',
  };
}

function setAuthCookie(res, token) {
  res.cookie(cookieName, token, getCookieOptions());
}

function clearAuthCookie(res) {
  res.clearCookie(cookieName, getCookieOptions());
}

module.exports = { cookieName, clearAuthCookie, setAuthCookie };
