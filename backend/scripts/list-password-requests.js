const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { pool } = require('../db/pool');
const passwordResetService = require('../services/passwordResetService');

async function main() {
  const requests = await passwordResetService.listRequests({ status: 'pending', limit: 200, offset: 0 });
  if (!requests.length) {
    console.log('Tidak ada permintaan reset password pending.');
    return;
  }

  console.log(`Permintaan reset password pending: ${requests.length}`);
  for (const request of requests) {
    console.log(`- ${request.username} (${request.role}) | diminta: ${new Date(request.requestedAt).toISOString()} | id: ${request.userId}`);
  }
}

main()
  .catch((error) => {
    console.error('Gagal memuat permintaan reset:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
