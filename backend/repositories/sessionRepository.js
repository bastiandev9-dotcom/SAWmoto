const { pool } = require('../db/pool');

async function create({ userId, tokenHash, csrfHash, expiresAt, ip, userAgent }) {
  const result = await pool.query(
    `INSERT INTO auth_sessions (user_id, token_hash, csrf_hash, expires_at, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, user_id, expires_at, created_at`,
    [userId, tokenHash, csrfHash, expiresAt, ip || null, userAgent || null],
  );
  return result.rows[0];
}

async function findValidByTokenHash(tokenHash) {
  const result = await pool.query(
    `SELECT s.id AS session_id, s.user_id, s.expires_at, s.csrf_hash,
            u.id, u.username, u.role, u.is_active, u.last_login_at,
            u.created_at, u.updated_at
     FROM auth_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > CURRENT_TIMESTAMP
       AND u.is_active = TRUE`,
    [tokenHash],
  );
  return result.rows[0] || null;
}

async function touch(sessionId) {
  await pool.query('UPDATE auth_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE id = $1', [sessionId]);
}

async function updateCsrfHash(sessionId, csrfHash) {
  await pool.query('UPDATE auth_sessions SET csrf_hash = $1 WHERE id = $2', [csrfHash, sessionId]);
}

async function revokeByTokenHash(tokenHash) {
  await pool.query(
    'UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE token_hash = $1 AND revoked_at IS NULL',
    [tokenHash],
  );
}

async function revokeAllForUser(userId, exceptSessionId = null) {
  if (exceptSessionId) {
    await pool.query(
      `UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP
       WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
      [userId, exceptSessionId],
    );
    return;
  }
  await pool.query(
    'UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL',
    [userId],
  );
}

async function deleteExpired() {
  await pool.query('DELETE FROM auth_sessions WHERE expires_at <= CURRENT_TIMESTAMP');
}

module.exports = {
  create,
  findValidByTokenHash,
  touch,
  updateCsrfHash,
  revokeByTokenHash,
  revokeAllForUser,
  deleteExpired,
};
