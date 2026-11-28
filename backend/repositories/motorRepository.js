const { pool } = require('../db/pool');

const UPDATE_FIELDS = ['kode', 'nama', 'tipe', 'harga', 'tangki', 'cc'];
const MOTOR_COLUMNS = 'motor_id, kode, nama, tipe, harga, tangki, cc, is_shared, owner_id';

function mapMotor(row, user = null) {
  if (!row) return null;
  const harga = Number(row.harga);
  if (!Number.isSafeInteger(harga)) {
    throw new Error('Harga PostgreSQL berada di luar rentang aman JavaScript');
  }
  const canEdit = Boolean(user && (user.role === 'admin' || (!row.is_shared && row.owner_id === user.id)));
  return {
    id: row.motor_id,
    kode: row.kode,
    nama: row.nama,
    tipe: row.tipe,
    harga,
    tangki: Number(row.tangki),
    cc: row.cc,
    scope: row.is_shared ? 'shared' : 'private',
    canEdit,
  };
}

function buildAccess(user, params) {
  if (!user) {
    params.push(true);
    return 'is_shared = $' + (params.length);
  }
  if (user.role === 'admin') return 'TRUE';
  params.push(user.id);
  return `(is_shared = TRUE OR owner_id = $${params.length})`;
}

async function findAll({ scope = 'all', ids = [], user = null } = {}) {
  const conditions = [];
  const params = [];

  if (scope === 'shared') {
    conditions.push('is_shared = TRUE');
  } else if (scope === 'mine') {
    if (!user) return [];
    params.push(user.id);
    conditions.push(`is_shared = FALSE AND owner_id = $${params.length}`);
  } else {
    conditions.push(buildAccess(user, params));
  }

  if (ids.length) {
    params.push(ids);
    conditions.push(`motor_id = ANY($${params.length}::uuid[])`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT ${MOTOR_COLUMNS} FROM motors ${where} ORDER BY kode`,
    params,
  );
  return result.rows.map((row) => mapMotor(row, user));
}

async function findById(id, user = null) {
  const params = [id];
  const access = buildAccess(user, params);
  const result = await pool.query(
    `SELECT ${MOTOR_COLUMNS} FROM motors WHERE motor_id = $1 AND ${access}`,
    params,
  );
  return mapMotor(result.rows[0], user);
}

async function existsByCode(kode, { ownerId = null, isShared = false } = {}) {
  const result = isShared
    ? await pool.query('SELECT 1 FROM motors WHERE kode = $1 AND is_shared = TRUE', [kode])
    : await pool.query('SELECT 1 FROM motors WHERE kode = $1 AND is_shared = FALSE AND owner_id = $2', [kode, ownerId]);
  return result.rowCount > 0;
}

async function create(motor, user) {
  const isShared = motor.isShared === true;
  if (isShared && user.role !== 'admin') {
    const error = new Error('Hanya admin yang dapat membuat motor katalog bersama');
    error.status = 403;
    throw error;
  }
  const ownerId = isShared ? null : user.id;
  const result = await pool.query(
    `INSERT INTO motors (kode, nama, tipe, harga, tangki, cc, is_shared, owner_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${MOTOR_COLUMNS}`,
    [motor.kode, motor.nama, motor.tipe, motor.harga, motor.tangki, motor.cc, isShared, ownerId],
  );
  return mapMotor(result.rows[0], user);
}

async function update(id, motor, user) {
  const fields = UPDATE_FIELDS.filter((field) => Object.hasOwn(motor, field));
  if (!fields.length) return findById(id, user);

  const assignments = fields.map((field, index) => `${field} = $${index + 1}`);
  const values = fields.map((field) => motor[field]);
  const params = [...values, id];
  let access;
  if (user.role === 'admin') {
    access = 'TRUE';
  } else {
    params.push(user.id);
    access = `is_shared = FALSE AND owner_id = $${params.length}`;
  }

  const result = await pool.query(
    `UPDATE motors SET ${assignments.join(', ')} WHERE motor_id = $${fields.length + 1} AND ${access}
     RETURNING ${MOTOR_COLUMNS}`,
    params,
  );
  return mapMotor(result.rows[0], user);
}

async function deleteById(id, user) {
  const params = [id];
  let access;
  if (user.role === 'admin') {
    access = 'TRUE';
  } else {
    params.push(user.id);
    access = `is_shared = FALSE AND owner_id = $${params.length}`;
  }
  const result = await pool.query(
    `DELETE FROM motors WHERE motor_id = $1 AND ${access} RETURNING ${MOTOR_COLUMNS}`,
    params,
  );
  return mapMotor(result.rows[0], user);
}

module.exports = {
  findAll,
  findById,
  existsByCode,
  create,
  update,
  deleteById,
};
