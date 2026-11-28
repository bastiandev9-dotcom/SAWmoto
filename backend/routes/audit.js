const express = require('express');
const router = express.Router();
const { optionalAuth, requireAdmin } = require('../middleware/auth');
const auditRepository = require('../repositories/auditRepository');

router.use(optionalAuth);
router.use(requireAdmin);

router.get('/', async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const result = await auditRepository.findAll({
      limit,
      offset,
      actorUserId: req.query.actorUserId || null,
      entityType: req.query.entityType || null,
      action: req.query.action || null,
    });
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Gagal memuat audit log' });
  }
});

module.exports = router;
