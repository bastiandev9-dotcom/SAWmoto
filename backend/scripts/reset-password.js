const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { pool } = require('../db/pool');
const passwordResetService = require('../services/passwordResetService');
const { normalizeUsername, validatePassword } = require('../lib/validation');

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const username = normalizeUsername(arg('--username') || process.env.RESET_USERNAME);
  const password = validatePassword(
    arg('--password') || process.env.RESET_PASSWORD,
    'Password baru',
  );

  const updated = await passwordResetService.resetPasswordByUsername({
    username,
    newPassword: password,
  });
  if (!updated) {
    throw new Error('User tidak ditemukan atau tidak aktif');
  }

  console.log(`Password berhasil direset untuk: ${updated.username}`);
  console.log('Semua session user tersebut telah dicabut dan permintaan reset ditandai selesai.');
}

main()
  .catch((error) => {
    console.error('Reset password gagal:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
