const userRepository = require('../repositories/userRepository');
const sessionRepository = require('../repositories/sessionRepository');
const auditRepository = require('../repositories/auditRepository');
const {
  generateToken,
  hashToken,
  hashPassword,
  verifyPassword,
  sessionExpiry,
} = require('../lib/auth');

async function createSessionForUser(user, meta = {}) {
  const token = generateToken();
  const csrfToken = generateToken();
  const session = await sessionRepository.create({
    userId: user.id,
    tokenHash: hashToken(token),
    csrfHash: hashToken(csrfToken),
    expiresAt: sessionExpiry(),
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { token, csrfToken, session };
}

async function register({ username, password, role = 'user' }, meta = {}) {
  const passwordHash = await hashPassword(password);
  const user = await userRepository.create({ username, passwordHash, role });
  const session = await createSessionForUser(user, meta);
  await auditRepository.create({
    actorUserId: user.id,
    action: 'user.register',
    entityType: 'user',
    entityId: user.id,
    afterData: user,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { user, ...session };
}

async function login({ username, password }, meta = {}) {
  const record = await userRepository.findByUsername(username);
  if (!record || !record.is_active) return null;

  const valid = await verifyPassword(password, record.password_hash);
  if (!valid) return null;

  const user = userRepository.mapUser(record);
  const session = await createSessionForUser(user, meta);
  await userRepository.updateLastLogin(user.id);
  await auditRepository.create({
    actorUserId: user.id,
    action: 'auth.login',
    entityType: 'session',
    entityId: session.session.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { user, ...session };
}

async function loadSession(token) {
  if (!token) return null;
  const row = await sessionRepository.findValidByTokenHash(hashToken(token));
  if (!row) return null;

  await sessionRepository.touch(row.session_id);
  return {
    user: userRepository.mapUser(row),
    session: {
      id: row.session_id,
      expiresAt: row.expires_at,
      csrfHash: row.csrf_hash,
    },
  };
}

async function logout(token, meta = {}, actorUserId = null) {
  if (token) await sessionRepository.revokeByTokenHash(hashToken(token));
  await auditRepository.create({
    actorUserId,
    action: 'auth.logout',
    entityType: 'session',
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}

async function changePassword({ userId, currentPassword, newPassword, sessionId }, meta = {}) {
  const record = await userRepository.findById(userId);
  if (!record || !record.is_active) return false;
  const valid = await verifyPassword(currentPassword, record.password_hash);
  if (!valid) return false;

  const passwordHash = await hashPassword(newPassword);
  await userRepository.setPassword(userId, passwordHash);
  await sessionRepository.revokeAllForUser(userId, sessionId);
  await auditRepository.create({
    actorUserId: userId,
    action: 'user.password_change',
    entityType: 'user',
    entityId: userId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return true;
}

module.exports = {
  createSessionForUser,
  register,
  login,
  loadSession,
  logout,
  changePassword,
};
