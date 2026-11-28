const express = require('express');
const router = express.Router();
const motorRepository = require('../repositories/motorRepository');
const kriteriaRepository = require('../repositories/kriteriaRepository');
const { hitungSAW } = require('../lib/saw');
const { buildReasons } = require('../lib/sawReason');
const { sendDatabaseError } = require('../lib/errors');
const { optionalAuth, requireAuth, requireRole, requireCsrf } = require('../middleware/auth');
const { recordAudit } = require('../lib/audit');
const {
  validateMotorInput,
  validateSawIds,
  validateBobotOverride,
} = require('../lib/validation');

router.use(optionalAuth);

router.get('/', requireAuth, async (req, res) => {
  try {
    const scope = req.query.scope || 'all';
    if (!['all', 'shared', 'mine'].includes(scope)) {
      return res.status(400).json({ message: 'Scope harus all, shared, atau mine' });
    }
    res.json(await motorRepository.findAll({ scope, user: req.user }));
  } catch (error) {
    sendDatabaseError(res, error);
  }
});

router.get('/calculate/saw', requireAuth, async (req, res) => {
  try {
    const [motors, kriteria] = await Promise.all([
      motorRepository.findAll({ user: req.user }),
      kriteriaRepository.findAll(),
    ]);

    if (motors.length < 2) {
      return res.status(400).json({ message: 'Minimal 2 motor diperlukan' });
    }
    if (!kriteria.length) {
      return res.status(400).json({ message: 'Kriteria belum tersedia' });
    }

    res.json(buildReasons(hitungSAW(motors, kriteria)));
  } catch (error) {
    sendDatabaseError(res, error);
  }
});

router.post('/calculate/saw', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    if (typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ message: 'Body perhitungan harus berupa object' });
    }

    const ids = validateSawIds(body.ids);
    const [motors, kriteria] = await Promise.all([
      motorRepository.findAll({ ids, user: req.user }),
      kriteriaRepository.findAll(),
    ]);

    if (ids.length && motors.length !== ids.length) {
      return res.status(404).json({ message: 'Sebagian motor tidak ditemukan atau tidak dapat diakses' });
    }
    if (motors.length < 2) {
      return res.status(400).json({ message: 'Minimal 2 motor diperlukan' });
    }
    if (!kriteria.length) {
      return res.status(400).json({ message: 'Kriteria belum tersedia' });
    }

    const bobotOverride = validateBobotOverride(body.bobot, kriteria);
    res.json(buildReasons(hitungSAW(motors, kriteria, bobotOverride)));
  } catch (error) {
    sendDatabaseError(res, error);
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const motor = await motorRepository.findById(req.params.id, req.user);
    if (!motor) return res.status(404).json({ message: 'Motor tidak ditemukan' });
    res.json(motor);
  } catch (error) {
    sendDatabaseError(res, error);
  }
});

router.post('/', requireAuth, requireRole('user', 'admin'), requireCsrf, async (req, res) => {
  try {
    const motor = validateMotorInput(req.body);
    const isShared = motor.isShared === true;
    if (isShared && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Hanya admin yang dapat membuat motor katalog bersama' });
    }
    if (await motorRepository.existsByCode(motor.kode, { ownerId: isShared ? null : req.user.id, isShared })) {
      return res.status(409).json({ message: `Kode motor ${motor.kode} sudah digunakan` });
    }

    const created = await motorRepository.create(motor, req.user);
    await recordAudit(req, {
      action: 'motor.create',
      entityType: 'motor',
      entityId: created.id,
      afterData: created,
    });
    res.status(201).json(created);
  } catch (error) {
    sendDatabaseError(res, error, `Kode motor ${req.body?.kode || ''} sudah digunakan`);
  }
});

router.put('/:id', requireAuth, requireRole('user', 'admin'), requireCsrf, async (req, res) => {
  try {
    const motor = validateMotorInput(req.body, { partial: true });
    const existing = await motorRepository.findById(req.params.id, req.user);
    if (!existing) return res.status(404).json({ message: 'Motor tidak ditemukan' });
    if (!existing.canEdit) return res.status(403).json({ message: 'Motor katalog bersama tidak dapat diubah user biasa' });

    const updated = await motorRepository.update(req.params.id, motor, req.user);
    if (!updated) return res.status(404).json({ message: 'Motor tidak ditemukan' });
    await recordAudit(req, {
      action: 'motor.update',
      entityType: 'motor',
      entityId: updated.id,
      beforeData: existing,
      afterData: updated,
    });
    res.json(updated);
  } catch (error) {
    sendDatabaseError(res, error, 'Kode motor sudah digunakan');
  }
});

router.delete('/:id', requireAuth, requireRole('user', 'admin'), requireCsrf, async (req, res) => {
  try {
    const existing = await motorRepository.findById(req.params.id, req.user);
    if (!existing) return res.status(404).json({ message: 'Motor tidak ditemukan' });
    if (!existing.canEdit) return res.status(403).json({ message: 'Motor katalog bersama tidak dapat dihapus user biasa' });

    const deleted = await motorRepository.deleteById(req.params.id, req.user);
    if (!deleted) return res.status(404).json({ message: 'Motor tidak ditemukan' });
    await recordAudit(req, {
      action: 'motor.delete',
      entityType: 'motor',
      entityId: deleted.id,
      beforeData: existing,
    });
    res.json({ message: 'Motor berhasil dihapus', id: req.params.id });
  } catch (error) {
    sendDatabaseError(res, error);
  }
});

module.exports = router;
