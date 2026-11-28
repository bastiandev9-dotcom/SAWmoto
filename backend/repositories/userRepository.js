const { pool } = require('../db/pool');

const UPDATE_FIELDS = ['username', 'role', 'is_active'];

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    isActive: row.is_active,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findByUsername(username) {
  const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
  return result.rows[0] || null;
}

async function findById(id) {
  const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function existsByUsername(username) {
  const result = await pool.query('SELECT 1 FROM users WHERE username = $1', [username]);
  return result.rowCount > 0;
}

async function findAll() {
  const result = await pool.query('SELECT * FROM users ORDER BY created_at DESC');
  return result.rows.map(mapUser);
}

async function create({ username, passwordHash, role = 'user' }) {
  const result = await pool.query(
    `INSERT INTO users (username, password_hash, role)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [username, passwordHash, role],
  );
  return mapUser(result.rows[0]);
}

async function update(id, values) {
  const fields = UPDATE_FIELDS.filter((field) => Object.hasOwn(values, field));
  if (!fields.length) return mapUser(await findById(id));

  const assignments = fields.map((field, index) => `${field} = $${index + 1}`);
  const params = fields.map((field) => values[field]);
  const result = await pool.query(
    `UPDATE users SET ${assignments.join(', ')} WHERE id = $${fields.length + 1} RETURNING *`,
    [...params, id],
  );
  return mapUser(result.rows[0]);
}

async function setPassword(id, passwordHash) {
  const result = await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING *', [passwordHash, id]);
  return mapUser(result.rows[0]);
}

async function updateLastLogin(id) {
  await pool.query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1', [id]);
}

async function countActiveAdmins() {
  const result = await pool.query("SELECT count(*) FROM users WHERE role = 'admin' AND is_active = TRUE");
  return Number(result.rows[0].count);
}

module.exports = {
  mapUser,
  findByUsername,
  findById,
  existsByUsername,
  findAll,
  create,
  update,
  setPassword,
  updateLastLogin,
  countActiveAdmins,
};
