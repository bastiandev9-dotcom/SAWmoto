const { pool } = require('../db/pool');

function mapRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    role: row.role,
    status: row.status,
    requestedAt: row.requested_at,
    approvedAt: row.approved_at || null,
    resolvedAt: row.resolved_at,
  };
}

async function createPending({ userId, ip, userAgent }) {
  const result = await pool.query(
    `INSERT INTO password_reset_requests (user_id, ip, user_agent)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) WHERE status = 'pending' DO NOTHING
     RETURNING id`,
    [userId, ip || null, userAgent || null],
  );
  return result.rowCount > 0;
}

async function createOrRotatePending({ userId, tokenHash, expiresAt, ip, userAgent }) {
  const result = await pool.query(
    `INSERT INTO password_reset_requests (user_id, token_hash, expires_at, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) WHERE status = 'pending'
     DO UPDATE SET
       token_hash = EXCLUDED.token_hash,
       expires_at = EXCLUDED.expires_at,
       requested_at = CURRENT_TIMESTAMP,
       ip = EXCLUDED.ip,
       user_agent = EXCLUDED.user_agent
     RETURNING id, expires_at`,
    [userId, tokenHash, expiresAt, ip || null, userAgent || null],
  );
  return result.rows[0] || null;
}

async function createOrRotatePendingWithSecret({ userId, requestSecretHash, ip, userAgent }) {
  const result = await pool.query(
    `INSERT INTO password_reset_requests (user_id, request_secret_hash, ip, user_agent)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) WHERE status = 'pending'
     DO UPDATE SET
       request_secret_hash = EXCLUDED.request_secret_hash,
       requested_at = CURRENT_TIMESTAMP,
       ip = EXCLUDED.ip,
       user_agent = EXCLUDED.user_agent,
       approved_at = NULL,
       token_hash = NULL,
       expires_at = NULL
     RETURNING id, requested_at`,
    [userId, requestSecretHash, ip || null, userAgent || null],
  );
  return result.rows[0] || null;
}

async function findPendingBySecretHash(requestSecretHash) {
  const result = await pool.query(
    `SELECT id, user_id, approved_at, token_hash, expires_at
     FROM password_reset_requests
     WHERE request_secret_hash = $1
       AND status = 'pending'
       AND requested_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'`,
    [requestSecretHash],
  );
  return result.rows[0] || null;
}

async function approvePendingByUserId(userId) {
  const result = await pool.query(
    `UPDATE password_reset_requests
     SET approved_at = CURRENT_TIMESTAMP, token_hash = NULL, expires_at = NULL
     WHERE user_id = $1
       AND status = 'pending'
       AND requested_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'
     RETURNING id, user_id, approved_at`,
    [userId],
  );
  return result.rows[0] || null;
}

async function issueTokenForSecretHash({ requestSecretHash, tokenHash, expiresAt }) {
  const result = await pool.query(
    `UPDATE password_reset_requests
     SET token_hash = $2, expires_at = $3
     WHERE request_secret_hash = $1
       AND status = 'pending'
       AND approved_at IS NOT NULL
       AND token_hash IS NULL
       AND requested_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'
     RETURNING id, user_id, expires_at`,
    [requestSecretHash, tokenHash, expiresAt],
  );
  return result.rows[0] || null;
}

async function findValidByTokenHash(tokenHash) {
  const result = await pool.query(
    `SELECT id, user_id, expires_at
     FROM password_reset_requests
     WHERE token_hash = $1
       AND status = 'pending'
       AND expires_at > CURRENT_TIMESTAMP`,
    [tokenHash],
  );
  return result.rows[0] || null;
}

async function consumeValidToken(tokenHash) {
  const result = await pool.query(
    `UPDATE password_reset_requests
     SET status = 'resolved', resolved_at = CURRENT_TIMESTAMP
     WHERE token_hash = $1
       AND status = 'pending'
       AND expires_at > CURRENT_TIMESTAMP
     RETURNING id, user_id`,
    [tokenHash],
  );
  return result.rows[0] || null;
}

async function markResolved(id, resolvedBy = null) {
  await pool.query(
    `UPDATE password_reset_requests
     SET status = 'resolved', resolved_at = CURRENT_TIMESTAMP, resolved_by = $2
     WHERE id = $1 AND status = 'pending'`,
    [id, resolvedBy],
  );
}

async function findAll({ status = 'pending', limit = 100, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (status !== 'all') {
    params.push(status);
    conditions.push(`r.status = $${params.length}`);
  }
  if (status === 'pending') {
    conditions.push("r.requested_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'");
  }
  params.push(limit);
  const limitIndex = params.length;
  params.push(offset);
  const offsetIndex = params.length;

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT r.id, r.user_id, u.username, u.role, r.status, r.requested_at, r.approved_at, r.resolved_at
     FROM password_reset_requests r
     JOIN users u ON u.id = r.user_id
     ${where}
     ORDER BY r.requested_at ASC
     LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params,
  );
  return result.rows.map(mapRequest);
}

async function resolveForUser(userId, resolvedBy = null) {
  await pool.query(
    `UPDATE password_reset_requests
     SET status = 'resolved', resolved_at = CURRENT_TIMESTAMP, resolved_by = $2
     WHERE user_id = $1 AND status = 'pending'`,
    [userId, resolvedBy],
  );
}

module.exports = {
  createPending,
  createOrRotatePending,
  createOrRotatePendingWithSecret,
  findPendingBySecretHash,
  approvePendingByUserId,
  issueTokenForSecretHash,
  findValidByTokenHash,
  consumeValidToken,
  markResolved,
  findAll,
  resolveForUser,
};
