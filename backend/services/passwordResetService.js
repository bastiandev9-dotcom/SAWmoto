const userRepository = require('../repositories/userRepository');
const sessionRepository = require('../repositories/sessionRepository');
const passwordResetRepository = require('../repositories/passwordResetRepository');
const auditRepository = require('../repositories/auditRepository');
const { generateToken, hashToken, hashPassword } = require('../lib/auth');

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

function resetTokenExpiry() {
  const minutes = Number(process.env.PASSWORD_RESET_TTL_MINUTES || 15);
  return new Date(Date.now() + minutes * 60 * 1000);
}

async function requestReset({ username, ip, userAgent }, { issueToken = true } = {}) {
  const normalized = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const token = issueToken ? generateToken() : null;
  const expiresAt = issueToken ? resetTokenExpiry() : null;

  if (!USERNAME_PATTERN.test(normalized)) {
    return { user: null, token, expiresAt };
  }

  const user = await userRepository.findByUsername(normalized);
  if (!user || !user.is_active) {
    return { user: null, token, expiresAt };
  }

  if (issueToken) {
    await passwordResetRepository.createOrRotatePending({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt,
      ip,
      userAgent,
    });
  } else {
    await passwordResetRepository.createPending({ userId: user.id, ip, userAgent });
  }

  await auditRepository.create({
    actorUserId: user.id,
    action: 'auth.password_reset_request',
    entityType: 'user',
    entityId: user.id,
    ip,
    userAgent,
  });

  return { user: userRepository.mapUser(user), token, expiresAt };
}

async function issueResetTokenForUser({ userId, ip, userAgent }) {
  const user = await userRepository.findById(userId);
  if (!user || !user.is_active) return null;

  const token = generateToken();
  const expiresAt = resetTokenExpiry();
  await passwordResetRepository.createOrRotatePending({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt,
    ip,
    userAgent,
  });

  return { user: userRepository.mapUser(user), token, expiresAt };
}

async function listRequests(options = {}) {
  return passwordResetRepository.findAll(options);
}

async function resetPasswordWithToken({ token, newPassword, ip, userAgent }) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;

  const request = await passwordResetRepository.consumeValidToken(hashToken(token));
  if (!request) return null;

  const existing = await userRepository.findById(request.user_id);
  if (!existing || !existing.is_active) return null;

  const passwordHash = await hashPassword(newPassword);
  await userRepository.setPassword(existing.id, passwordHash);
  await sessionRepository.revokeAllForUser(existing.id);
  await auditRepository.create({
    actorUserId: existing.id,
    action: 'user.password_reset_token',
    entityType: 'user',
    entityId: existing.id,
    ip,
    userAgent,
  });

  return userRepository.mapUser(await userRepository.findById(existing.id));
}

async function resetPasswordForUser({ userId, newPassword, actorUserId = null, ip, userAgent }) {
  const existing = await userRepository.findById(userId);
  if (!existing || !existing.is_active) return null;

  const passwordHash = await hashPassword(newPassword);
  await userRepository.setPassword(userId, passwordHash);
  await sessionRepository.revokeAllForUser(userId);
  await passwordResetRepository.resolveForUser(userId, actorUserId);
  await auditRepository.create({
    actorUserId,
    action: actorUserId ? 'user.password_reset' : 'user.password_reset_cli',
    entityType: 'user',
    entityId: userId,
    ip,
    userAgent,
  });

  return userRepository.mapUser(await userRepository.findById(userId));
}

async function resetPasswordByUsername({ username, newPassword, actorUserId = null, ip, userAgent }) {
  const normalized = typeof username === 'string' ? username.trim().toLowerCase() : '';
  if (!USERNAME_PATTERN.test(normalized)) return null;

  const user = await userRepository.findByUsername(normalized);
  if (!user) return null;

  return resetPasswordForUser({
    userId: user.id,
    newPassword,
    actorUserId,
    ip,
    userAgent,
  });
}

module.exports = {
  requestReset,
  issueResetTokenForUser,
  listRequests,
  resetPasswordWithToken,
  resetPasswordForUser,
  resetPasswordByUsername,
};
