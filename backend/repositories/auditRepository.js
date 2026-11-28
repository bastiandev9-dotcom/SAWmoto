const { pool } = require('../db/pool');

async function create({ actorUserId = null, action, entityType, entityId = null, beforeData = null, afterData = null, ip = null, userAgent = null }) {
  await pool.query(
    `INSERT INTO audit_logs
      (actor_user_id, action, entity_type, entity_id, before_data, after_data, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8)`,
    [
      actorUserId,
      action,
      entityType,
      entityId,
      beforeData == null ? null : JSON.stringify(beforeData),
      afterData == null ? null : JSON.stringify(afterData),
      ip,
      userAgent,
    ],
  );
}

async function findAll({ limit = 50, offset = 0, actorUserId = null, entityType = null, action = null } = {}) {
  const conditions = [];
  const params = [];

  if (actorUserId) {
    params.push(actorUserId);
    conditions.push(`actor_user_id = $${params.length}`);
  }
  if (entityType) {
    params.push(entityType);
    conditions.push(`entity_type = $${params.length}`);
  }
  if (action) {
    params.push(action);
    conditions.push(`action = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit, offset);
  const result = await pool.query(
    `SELECT a.*, u.username AS actor_username
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_user_id
     ${where}
     ORDER BY a.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  const countResult = await pool.query(`SELECT count(*) FROM audit_logs a ${where}`, params.slice(0, -2));
  return { rows: result.rows, total: Number(countResult.rows[0].count) };
}

module.exports = { create, findAll };
