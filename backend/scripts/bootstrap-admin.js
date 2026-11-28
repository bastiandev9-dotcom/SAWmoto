const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { pool } = require('../db/pool');
const userRepository = require('../repositories/userRepository');
const { hashPassword } = require('../lib/auth');
const { normalizeUsername, validatePassword } = require('../lib/validation');

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_BOOTSTRAP !== 'true') {
    throw new Error('Bootstrap produksi membutuhkan ALLOW_PRODUCTION_BOOTSTRAP=true');
  }

  const username = normalizeUsername(arg('--username') || process.env.BOOTSTRAP_ADMIN_USERNAME);
  const password = validatePassword(arg('--password') || process.env.BOOTSTRAP_ADMIN_PASSWORD, 'Password admin');

  if (await userRepository.countActiveAdmins() > 0) {
    console.log('Admin aktif sudah tersedia, bootstrap dilewati.');
    return;
  }
  if (await userRepository.existsByUsername(username)) {
    throw new Error('Username sudah digunakan');
  }

  const passwordHash = await hashPassword(password);
  const user = await userRepository.create({ username, passwordHash, role: 'admin' });
  console.log(`Admin dibuat: ${user.username}`);
}

main()
  .catch((error) => {
    console.error('Bootstrap admin gagal:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
