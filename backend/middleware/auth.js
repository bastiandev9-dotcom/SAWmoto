const authService = require('../services/authService');
const {
  AUTH_COOKIE,
  CSRF_COOKIE,
  hashToken,
  safeEqual,
  cookieOptions,
  csrfCookieOptions,
} = require('../lib/auth');

async function optionalAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return next();

  try {
    const result = await authService.loadSession(token);
    if (result) {
      req.user = result.user;
      req.authSession = result.session;
      req.authToken = token;
    }
  } catch (error) {
    console.error('Session lookup gagal:', error.message);
  }
  return next();
}

async function requireAuth(req, res, next) {
  if (!req.user) {
    res.clearCookie(AUTH_COOKIE, cookieOptions());
    res.clearCookie(CSRF_COOKIE, csrfCookieOptions());
    return res.status(401).json({ message: 'Login diperlukan' });
  }
  return next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Login diperlukan' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Role tidak diizinkan' });
    }
    return next();
  };
}

function requireCsrf(req, res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get('x-csrf-token');
  const sessionMatches = req.authSession && hashToken(headerToken || '') === req.authSession.csrfHash;
  if (!safeEqual(cookieToken, headerToken) || !sessionMatches) {
    return res.status(403).json({ message: 'CSRF token tidak valid' });
  }
  return next();
}

module.exports = {
  optionalAuth,
  requireAuth,
  requireRole,
  requireAdmin: requireRole('admin'),
  requireCsrf,
};
