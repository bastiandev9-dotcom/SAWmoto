const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const AUTH_COOKIE = 'sawmoto_admin';
const CSRF_COOKIE = 'sawmoto_csrf';

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function verifyPassword(password, passwordHash) {
  if (typeof password !== 'string' || !password) return false;
  return bcrypt.compare(password, passwordHash);
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

function csrfCookieOptions() {
  return {
    ...cookieOptions(),
    httpOnly: false,
  };
}

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function sessionExpiry() {
  const hours = Number(process.env.SESSION_TTL_HOURS || 8);
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

module.exports = {
  AUTH_COOKIE,
  CSRF_COOKIE,
  generateToken,
  hashToken,
  hashPassword,
  verifyPassword,
  cookieOptions,
  csrfCookieOptions,
  safeEqual,
  sessionExpiry,
};
