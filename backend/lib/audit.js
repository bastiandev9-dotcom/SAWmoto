const auditRepository = require('../repositories/auditRepository');

function requestMeta(req) {
  return {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  };
}

async function recordAudit(req, data) {
  try {
    await auditRepository.create({
      actorUserId: req.user?.id || null,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      ...data,
    });
  } catch (error) {
    console.error('Audit log gagal:', error.message);
  }
}

module.exports = { recordAudit, requestMeta };
