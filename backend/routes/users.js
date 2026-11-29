const express = require('express');
const router = express.Router();
const { optionalAuth, requireAdmin, requireCsrf } = require('../middleware/auth');
const userRepository = require('../repositories/userRepository');
const sessionRepository = require('../repositories/sessionRepository');
const passwordResetService = require('../services/passwordResetService');
const { hashPassword } = require('../lib/auth');
const { recordAudit } = require('../lib/audit');
const {
  validateCreateUserInput,
  validateUpdateUserInput,
  validatePassword,
} = require('../lib/validation');

router.use(optionalAuth);
router.use(requireAdmin);

router.get('/', async (req, res) => {
  try {
    res.json(await userRepository.findAll());
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Gagal memuat user' });
  }
});

router.get('/password-resets', async (req, res) => {
  try {
    const status = ['pending', 'resolved', 'all'].includes(req.query.status) ? req.query.status : 'pending';
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    res.json(await passwordResetService.listRequests({ status, limit, offset }));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Gagal memuat permintaan reset password' });
  }
});

router.post('/:id/password-reset-token', requireCsrf, async (req, res) => {
  try {
    const result = await passwordResetService.issueResetTokenForUser({
      userId: req.params.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    if (!result) return res.status(404).json({ message: 'User tidak ditemukan atau tidak aktif' });

    await recordAudit(req, {
      action: 'user.password_reset_token_issued',
      entityType: 'user',
      entityId: result.user.id,
    });

    res.set('Cache-Control', 'no-store');
    res.json({ token: result.token, expiresAt: result.expiresAt });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Gagal membuat token reset password' });
  }
});

router.post('/', requireCsrf, async (req, res) => {
  try {
    const input = validateCreateUserInput(req.body);
    if (await userRepository.existsByUsername(input.username)) {
      return res.status(409).json({ message: 'Username sudah digunakan' });
    }

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.create({ username: input.username, passwordHash, role: input.role });
    await recordAudit(req, {
      action: 'user.create',
      entityType: 'user',
      entityId: user.id,
      afterData: user,
    });
    res.status(201).json(user);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'Username sudah digunakan' });
    if (error.status === 400) return res.status(400).json({ message: error.message });
    console.error(error);
    res.status(500).json({ message: 'Gagal membuat user' });
  }
});

router.put('/:id', requireCsrf, async (req, res) => {
  try {
    const input = validateUpdateUserInput(req.body);
    const existing = await userRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'User tidak ditemukan' });

    if (input.username && input.username !== existing.username && await userRepository.existsByUsername(input.username)) {
      return res.status(409).json({ message: 'Username sudah digunakan' });
    }

    const wasActiveAdmin = existing.role === 'admin' && existing.is_active;
    const willBeActiveAdmin = (input.role || existing.role) === 'admin' && (input.is_active ?? existing.is_active);
    if (wasActiveAdmin && !willBeActiveAdmin && await userRepository.countActiveAdmins() <= 1) {
      return res.status(400).json({ message: 'Minimal satu admin aktif harus tersisa' });
    }

    const before = userRepository.mapUser(existing);
    const updated = await userRepository.update(req.params.id, input);
    if (input.role || Object.hasOwn(input, 'is_active')) {
      await sessionRepository.revokeAllForUser(updated.id);
    }
    await recordAudit(req, {
      action: 'user.update',
      entityType: 'user',
      entityId: updated.id,
      beforeData: before,
      afterData: updated,
    });
    res.json(updated);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'Username sudah digunakan' });
    if (error.status === 400) return res.status(400).json({ message: error.message });
    console.error(error);
    res.status(500).json({ message: 'Gagal memperbarui user' });
  }
});

router.post('/:id/reset-password', requireCsrf, async (req, res) => {
  try {
    const password = validatePassword(req.body?.password, 'Password baru');
    const updated = await passwordResetService.resetPasswordForUser({
      userId: req.params.id,
      newPassword: password,
      actorUserId: req.user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    if (!updated) return res.status(404).json({ message: 'User tidak ditemukan atau tidak aktif' });
    res.json({ message: 'Password user berhasil direset' });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ message: error.message });
    console.error(error);
    res.status(500).json({ message: 'Gagal reset password' });
  }
});

router.post('/:id/revoke-sessions', requireCsrf, async (req, res) => {
  try {
    const existing = await userRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'User tidak ditemukan' });
    await sessionRepository.revokeAllForUser(req.params.id);
    await recordAudit(req, {
      action: 'user.sessions_revoke',
      entityType: 'user',
      entityId: req.params.id,
    });
    res.json({ message: 'Session user dicabut' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Gagal mencabut session' });
  }
});

module.exports = router;
