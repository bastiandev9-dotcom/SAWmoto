const express = require('express');
const router = express.Router();
const {
  authLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  passwordResetPollLimiter,
} = require('../middleware/rateLimit');
const { optionalAuth, requireAuth, requireCsrf } = require('../middleware/auth');
const authService = require('../services/authService');
const passwordResetService = require('../services/passwordResetService');
const userRepository = require('../repositories/userRepository');
const sessionRepository = require('../repositories/sessionRepository');
const {
  AUTH_COOKIE,
  CSRF_COOKIE,
  generateToken,
  hashToken,
  cookieOptions,
  csrfCookieOptions,
} = require('../lib/auth');
const {
  validateRegistrationInput,
  validatePasswordChangeInput,
  validatePassword,
} = require('../lib/validation');

router.use(optionalAuth);

function showResetToken() {
  if (process.env.SHOW_RESET_TOKEN === 'true') return true;
  if (process.env.SHOW_RESET_TOKEN === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

function setSessionCookies(res, token, csrfToken) {
  res.cookie(AUTH_COOKIE, token, {
    ...cookieOptions(),
    maxAge: Number(process.env.SESSION_TTL_HOURS || 8) * 60 * 60 * 1000,
  });
  res.cookie(CSRF_COOKIE, csrfToken, {
    ...csrfCookieOptions(),
    maxAge: Number(process.env.SESSION_TTL_HOURS || 8) * 60 * 60 * 1000,
  });
}

function clearSessionCookies(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions());
  res.clearCookie(CSRF_COOKIE, csrfCookieOptions());
}

router.post('/register', authLimiter, async (req, res) => {
  try {
    const input = validateRegistrationInput(req.body);
    if (await userRepository.existsByUsername(input.username)) {
      return res.status(409).json({ message: 'Username sudah digunakan' });
    }

    const result = await authService.register(input, { ip: req.ip, userAgent: req.get('user-agent') });
    setSessionCookies(res, result.token, result.csrfToken);
    return res.status(201).json({ user: result.user, csrfToken: result.csrfToken });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Username sudah digunakan' });
    }
    if (error.status === 400) {
      return res.status(400).json({ message: error.message });
    }
    console.error('Registrasi gagal:', error.message);
    return res.status(500).json({ message: 'Registrasi gagal' });
  }
});

router.get('/setup-status', async (req, res) => {
  try {
    const activeAdmins = await userRepository.countActiveAdmins();
    return res.json({ available: activeAdmins === 0 });
  } catch (error) {
    console.error('Cek status setup gagal:', error.message);
    return res.status(500).json({ message: 'Gagal memeriksa status setup admin' });
  }
});

router.post('/setup-admin', authLimiter, async (req, res) => {
  try {
    if (await userRepository.countActiveAdmins() > 0) {
      return res.status(409).json({ message: 'Admin sudah tersedia, setup admin ditutup' });
    }

    const input = validateRegistrationInput(req.body);
    if (await userRepository.existsByUsername(input.username)) {
      return res.status(409).json({ message: 'Username sudah digunakan' });
    }

    const result = await authService.register(
      { ...input, role: 'admin' },
      { ip: req.ip, userAgent: req.get('user-agent') },
    );
    setSessionCookies(res, result.token, result.csrfToken);
    return res.status(201).json({ user: result.user, csrfToken: result.csrfToken });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Username sudah digunakan' });
    }
    if (error.status === 400) {
      return res.status(400).json({ message: error.message });
    }
    console.error('Setup admin gagal:', error.message);
    return res.status(500).json({ message: 'Setup admin gagal' });
  }
});

router.post('/forgot-password', forgotPasswordLimiter, async (req, res) => {
  try {
    const issueToken = showResetToken();
    const result = await passwordResetService.requestReset(
      {
        username: req.body?.username,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      },
      { issueToken },
    );

    const payload = {
      message: issueToken
        ? 'Permintaan reset diproses. Gunakan token untuk membuat password baru.'
        : 'Jika username terdaftar, permintaan reset telah dicatat. Tetap buka halaman ini sampai admin menyetujui.',
    };

    if (issueToken && result?.token) {
      payload.resetToken = result.token;
      payload.expiresAt = result.expiresAt;
    }

    if (!issueToken && result?.requestToken) {
      payload.requestToken = result.requestToken;
    }

    res.set('Cache-Control', 'no-store');
    return res.status(202).json(payload);
  } catch (error) {
    console.error('Permintaan reset password gagal:', error.message);
    return res.status(500).json({ message: 'Gagal memproses permintaan reset password' });
  }
});

router.post('/password-reset-poll', passwordResetPollLimiter, async (req, res) => {
  try {
    const requestToken = req.body?.requestToken;
    const configuredWait = Number(process.env.PASSWORD_RESET_POLL_WAIT_MS);
    const waitMs = Number.isFinite(configuredWait) ? Math.min(Math.max(configuredWait, 0), 15000) : 10000;
    const deadline = Date.now() + waitMs;

    let result = await passwordResetService.pollResetRequest({ requestToken });
    while (result.status === 'waiting' && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      result = await passwordResetService.pollResetRequest({ requestToken });
    }

    res.set('Cache-Control', 'no-store');
    return res.json(result);
  } catch (error) {
    console.error('Polling reset password gagal:', error.message);
    return res.status(500).json({ message: 'Gagal memeriksa status reset password' });
  }
});

router.post('/reset-password', resetPasswordLimiter, async (req, res) => {
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const newPassword = validatePassword(req.body?.newPassword, 'Password baru');
    const user = await passwordResetService.resetPasswordWithToken({
      token,
      newPassword,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    if (!user) {
      return res.status(400).json({ message: 'Token reset tidak valid atau sudah kedaluwarsa' });
    }

    return res.json({ message: 'Password berhasil direset. Silakan login dengan password baru.' });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ message: error.message });
    }
    console.error('Reset password gagal:', error.message);
    return res.status(500).json({ message: 'Reset password gagal' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = req.body?.password;
    const result = await authService.login({ username, password }, { ip: req.ip, userAgent: req.get('user-agent') });
    if (!result) {
      return res.status(401).json({ message: 'Username atau password salah' });
    }

    setSessionCookies(res, result.token, result.csrfToken);
    return res.json({ user: result.user, csrfToken: result.csrfToken });
  } catch (error) {
    console.error('Login gagal:', error.message);
    return res.status(500).json({ message: 'Login gagal' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  let csrfToken = req.cookies[CSRF_COOKIE];
  if (!csrfToken) {
    csrfToken = generateToken();
    await sessionRepository.updateCsrfHash(req.authSession.id, hashToken(csrfToken));
    res.cookie(CSRF_COOKIE, csrfToken, {
      ...csrfCookieOptions(),
      maxAge: Number(process.env.SESSION_TTL_HOURS || 8) * 60 * 60 * 1000,
    });
  }
  return res.json({ user: req.user, csrfToken });
});

router.post('/logout', requireAuth, requireCsrf, async (req, res) => {
  await authService.logout(req.authToken, { ip: req.ip, userAgent: req.get('user-agent') }, req.user.id);
  clearSessionCookies(res);
  return res.json({ message: 'Logout berhasil' });
});

router.post('/password', requireAuth, requireCsrf, authLimiter, async (req, res) => {
  try {
    const input = validatePasswordChangeInput(req.body);
    const changed = await authService.changePassword({
      userId: req.user.id,
      currentPassword: input.currentPassword,
      newPassword: input.newPassword,
      sessionId: req.authSession.id,
    }, { ip: req.ip, userAgent: req.get('user-agent') });

    if (!changed) {
      return res.status(400).json({ message: 'Password lama salah' });
    }
    return res.json({ message: 'Password berhasil diubah' });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ message: error.message });
    }
    console.error('Ganti password gagal:', error.message);
    return res.status(500).json({ message: 'Ganti password gagal' });
  }
});

module.exports = router;
