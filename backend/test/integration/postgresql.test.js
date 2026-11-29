const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

function getCookies(response) {
  const values = response.headers.getSetCookie
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean);
  return values.map((value) => value.split(';')[0]).join('; ');
}

test('integrasi API, PostgreSQL, autentikasi, CSRF, dan isolasi motor', { skip: !testDatabaseUrl }, async () => {
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.TEST_DATABASE_URL = testDatabaseUrl;
  process.env.PORT = '0';
  process.env.NODE_ENV = 'test';
  process.env.CORS_ORIGIN = 'http://localhost:3001';
  process.env.AUTH_RATE_LIMIT_MAX = '100';
  process.env.SHOW_RESET_TOKEN = 'true';
  process.env.FORGOT_PASSWORD_RATE_LIMIT_MAX = '3';
  process.env.RESET_PASSWORD_RATE_LIMIT_MAX = '3';
  process.env.PASSWORD_RESET_TTL_MINUTES = '15';
  process.env.PASSWORD_RESET_POLL_WAIT_MS = '0';

  const { pool, closePool } = require('../../db/pool');
  const motorRepository = require('../../repositories/motorRepository');
  const kriteriaRepository = require('../../repositories/kriteriaRepository');
  const userRepository = require('../../repositories/userRepository');
  const passwordResetRepository = require('../../repositories/passwordResetRepository');
  const passwordResetService = require('../../services/passwordResetService');
  const { hashToken } = require('../../lib/auth');
  const { start } = require('../../server');

  let server;
  let poolClosed = false;
  try {
    await pool.query('TRUNCATE TABLE audit_logs, auth_sessions, password_reset_requests, motors, criteria, users RESTART IDENTITY CASCADE');

    const passwordHash = await bcrypt.hash('integration-password', 4);
    const admin = await userRepository.create({ username: 'admin', passwordHash, role: 'admin' });
    const userOne = await userRepository.create({ username: 'user_one', passwordHash, role: 'user' });
    const userTwo = await userRepository.create({ username: 'user_two', passwordHash, role: 'user' });

    const motorA = await motorRepository.create({
      kode: 'T-A',
      nama: 'Motor Test A',
      tipe: 'Matic',
      harga: 10000000,
      tangki: 5,
      cc: 125,
      isShared: true,
    }, admin);
    const motorB = await motorRepository.create({
      kode: 'T-B',
      nama: 'Motor Test B',
      tipe: 'Sport',
      harga: 20000000,
      tangki: 6,
      cc: 150,
      isShared: true,
    }, admin);

    assert.equal(motorA.harga, 10000000);
    assert.equal((await motorRepository.findAll({ user: admin })).find((motor) => motor.kode === 'T-A').id, motorA.id);

    await assert.rejects(
      () => motorRepository.create({
        kode: 'T-A',
        nama: 'Duplikat',
        tipe: 'Matic',
        harga: 1,
        tangki: 1,
        cc: 1,
        isShared: true,
      }, admin),
      (error) => error.code === '23505',
    );

    const privateMotor = await motorRepository.create({
      kode: 'P-1',
      nama: 'Motor Pribadi',
      tipe: 'Moped',
      harga: 15000000,
      tangki: 4,
      cc: 110,
    }, userOne);

    assert.equal(privateMotor.scope, 'private');
    assert.equal(privateMotor.canEdit, true);
    assert.equal((await motorRepository.findAll({ user: userTwo })).some((motor) => motor.kode === 'P-1'), false);
    assert.equal((await motorRepository.findAll({ user: userOne })).find((motor) => motor.kode === 'P-1').canEdit, true);

    const updated = await motorRepository.update(motorA.id, { harga: 11000000 }, admin);
    assert.equal(updated.harga, 11000000);

    const kriteria = [
      { id: 'T-C1', label: 'Harga', key: 'harga', type: 'cost', bobot: 5 },
      { id: 'T-C2', label: 'Tangki', key: 'tangki', type: 'benefit', bobot: 3 },
      { id: 'T-C3', label: 'CC', key: 'cc', type: 'benefit', bobot: 4 },
    ];
    for (const item of kriteria) {
      await kriteriaRepository.create(item);
    }

    await assert.rejects(
      kriteriaRepository.create({
        id: 'T-C4',
        label: 'Harga Salah',
        key: 'harga',
        type: 'benefit',
        bobot: 1,
      }),
      (error) => error.code === '23514',
    );

    server = await start();
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).db, 'connected');

    const setupStatus = await fetch(`${baseUrl}/api/auth/setup-status`);
    assert.equal(setupStatus.status, 200);
    assert.equal((await setupStatus.json()).available, false);

    const closedSetup = await fetch(`${baseUrl}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin2', password: 'integration-password' }),
    });
    assert.equal(closedSetup.status, 409);

    const unauthorizedMotor = await fetch(`${baseUrl}/api/motors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kode: 'X-1', nama: 'X', tipe: 'Matic', harga: 1, tangki: 1, cc: 1 }),
    });
    assert.equal(unauthorizedMotor.status, 401);

    const unauthorizedCriteria = await fetch(`${baseUrl}/api/kriteria`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(kriteria[0]),
    });
    assert.equal(unauthorizedCriteria.status, 401);

    const unauthorizedMotorList = await fetch(`${baseUrl}/api/motors`);
    assert.equal(unauthorizedMotorList.status, 401);

    const unauthorizedCriteriaList = await fetch(`${baseUrl}/api/kriteria`);
    assert.equal(unauthorizedCriteriaList.status, 401);

    const unauthorizedCalculation = await fetch(`${baseUrl}/api/motors/calculate/saw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [motorA.id, motorB.id] }),
    });
    assert.equal(unauthorizedCalculation.status, 401);

    const wrongLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong-password' }),
    });
    assert.equal(wrongLogin.status, 401);

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'integration-password' }),
    });
    assert.equal(login.status, 200);
    const cookies = getCookies(login);
    const session = await login.json();
    assert.equal(session.user.role, 'admin');
    assert.equal(session.user.username, 'admin');
    assert.ok(session.csrfToken);

    const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: cookies } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).user.username, 'admin');

    const adminUsers = await fetch(`${baseUrl}/api/users`, { headers: { cookie: cookies } });
    assert.equal(adminUsers.status, 200);
    assert.equal((await adminUsers.json()).some((user) => user.username === 'admin'), true);

    const criteriaUpdate = await fetch(`${baseUrl}/api/kriteria/T-C1`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookies,
        'x-csrf-token': session.csrfToken,
      },
      body: JSON.stringify({ bobot: 6 }),
    });
    assert.equal(criteriaUpdate.status, 200);
    assert.equal((await criteriaUpdate.json()).bobot, 6);

    const registration = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_three', password: 'integration-password' }),
    });
    assert.equal(registration.status, 201);
    const registeredSession = await registration.json();
    assert.equal(registeredSession.user.role, 'user');

    const missingCsrf = await fetch(`${baseUrl}/api/motors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: cookies },
      body: JSON.stringify({ kode: 'X-2', nama: 'X', tipe: 'Matic', harga: 1, tangki: 1, cc: 1 }),
    });
    assert.equal(missingCsrf.status, 403);

    const authHeaders = {
      'Content-Type': 'application/json',
      cookie: cookies,
      'x-csrf-token': session.csrfToken,
    };

    const newMotor = {
      kode: 'T-C',
      nama: 'Motor Test C',
      tipe: 'Matic',
      harga: 20000000,
      tangki: 5.5,
      cc: 150,
      isShared: true,
    };

    const duplicate = await fetch(`${baseUrl}/api/motors`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(newMotor),
    });
    assert.equal(duplicate.status, 201);

    const duplicateAgain = await fetch(`${baseUrl}/api/motors`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(newMotor),
    });
    assert.equal(duplicateAgain.status, 409);

    const invalid = await fetch(`${baseUrl}/api/motors`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ ...newMotor, kode: 'T-D', harga: -1 }),
    });
    assert.equal(invalid.status, 400);

    const createdMotor = await duplicate.json();
    assert.equal(createdMotor.kode, 'T-C');
    assert.equal(createdMotor.scope, 'shared');

    const apiUpdated = await fetch(`${baseUrl}/api/motors/${createdMotor.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ harga: 21000000 }),
    });
    assert.equal(apiUpdated.status, 200);
    assert.equal((await apiUpdated.json()).harga, 21000000);

    const userOneLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_one', password: 'integration-password' }),
    });
    assert.equal(userOneLogin.status, 200);
    const userOneCookies = getCookies(userOneLogin);
    const userOneSession = await userOneLogin.json();
    const userOneHeaders = {
      'Content-Type': 'application/json',
      cookie: userOneCookies,
      'x-csrf-token': userOneSession.csrfToken,
    };

    const userOneMotor = await fetch(`${baseUrl}/api/motors`, {
      method: 'POST',
      headers: userOneHeaders,
      body: JSON.stringify({
        kode: 'U-1',
        nama: 'Motor User Satu',
        tipe: 'Moped',
        harga: 12000000,
        tangki: 4,
        cc: 110,
      }),
    });
    assert.equal(userOneMotor.status, 201);
    const userOneMotorData = await userOneMotor.json();
    assert.equal(userOneMotorData.scope, 'private');
    assert.equal(userOneMotorData.canEdit, true);

    const userTwoLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_two', password: 'integration-password' }),
    });
    assert.equal(userTwoLogin.status, 200);
    const userTwoCookies = getCookies(userTwoLogin);
    const userTwoSession = await userTwoLogin.json();

    const userTwoMotors = await fetch(`${baseUrl}/api/motors`, { headers: { cookie: userTwoCookies } });
    assert.equal(userTwoMotors.status, 200);
    const userTwoMotorList = await userTwoMotors.json();
    assert.equal(userTwoMotorList.some((motor) => motor.kode === 'U-1'), false);
    assert.equal(userTwoMotorList.some((motor) => motor.kode === 'T-A'), true);

    const forgot = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_one' }),
    });
    assert.equal(forgot.status, 202);
    const forgotBody = await forgot.json();
    assert.match(forgotBody.message, /token/i);
    assert.match(forgotBody.resetToken, /^[a-f0-9]{64}$/);
    assert.ok(forgotBody.expiresAt);

    const pendingResets = await fetch(`${baseUrl}/api/users/password-resets`, { headers: { cookie: cookies } });
    assert.equal(pendingResets.status, 200);
    const pendingList = await pendingResets.json();
    assert.equal(pendingList.length, 1);
    assert.equal(pendingList[0].username, 'user_one');
    assert.equal(pendingList[0].status, 'pending');

    const tokenReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: forgotBody.resetToken, newPassword: 'new-integration-password' }),
    });
    assert.equal(tokenReset.status, 200);

    const reusedToken = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: forgotBody.resetToken, newPassword: 'another-password' }),
    });
    assert.equal(reusedToken.status, 400);

    const invalidToken = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'a'.repeat(64), newPassword: 'another-password' }),
    });
    assert.equal(invalidToken.status, 400);

    const rateLimitedReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'b'.repeat(64), newPassword: 'another-password' }),
    });
    assert.equal(rateLimitedReset.status, 429);

    const oldPasswordLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_one', password: 'integration-password' }),
    });
    assert.equal(oldPasswordLogin.status, 401);

    const newPasswordLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_one', password: 'new-integration-password' }),
    });
    assert.equal(newPasswordLogin.status, 200);

    const staleSession = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: userOneCookies } });
    assert.equal(staleSession.status, 401);

    const pendingAfterReset = await fetch(`${baseUrl}/api/users/password-resets`, { headers: { cookie: cookies } });
    assert.equal(pendingAfterReset.status, 200);
    assert.deepEqual(await pendingAfterReset.json(), []);

    const forgotUserTwo = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_two' }),
    });
    assert.equal(forgotUserTwo.status, 202);
    const forgotUserTwoBody = await forgotUserTwo.json();
    assert.match(forgotUserTwoBody.resetToken, /^[a-f0-9]{64}$/);

    const pendingUserTwo = await fetch(`${baseUrl}/api/users/password-resets`, { headers: { cookie: cookies } });
    assert.equal(pendingUserTwo.status, 200);
    const pendingUserTwoList = await pendingUserTwo.json();
    assert.equal(pendingUserTwoList.length, 1);
    assert.equal(pendingUserTwoList[0].username, 'user_two');

    const adminReset = await fetch(`${baseUrl}/api/users/${userTwoSession.user.id}/reset-password`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ password: 'admin-reset-password' }),
    });
    assert.equal(adminReset.status, 200);

    const userTwoNewLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_two', password: 'admin-reset-password' }),
    });
    assert.equal(userTwoNewLogin.status, 200);

    const pendingAfterAdminReset = await fetch(`${baseUrl}/api/users/password-resets`, { headers: { cookie: cookies } });
    assert.deepEqual(await pendingAfterAdminReset.json(), []);

    const forgotUnknown = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tidak_ada' }),
    });
    assert.equal(forgotUnknown.status, 202);
    const forgotUnknownBody = await forgotUnknown.json();
    assert.match(forgotUnknownBody.resetToken, /^[a-f0-9]{64}$/);

    const pendingAfterUnknown = await fetch(`${baseUrl}/api/users/password-resets`, { headers: { cookie: cookies } });
    assert.deepEqual(await pendingAfterUnknown.json(), []);

    const productionReset = await passwordResetService.requestReset(
      { username: 'user_one', ip: null, userAgent: null },
      { issueToken: false },
    );
    assert.ok(productionReset.requestToken);
    assert.match(productionReset.requestToken, /^[a-f0-9]{64}$/);

    const pendingForApproval = await fetch(`${baseUrl}/api/users/password-resets`, { headers: { cookie: cookies } });
    assert.equal(pendingForApproval.status, 200);
    const pendingForApprovalList = await pendingForApproval.json();
    const pendingItem = pendingForApprovalList.find((request) => request.userId === userOne.id);
    assert.ok(pendingItem);
    assert.equal(pendingItem.approvedAt, null);

    const anonymousApprove = await fetch(`${baseUrl}/api/users/${userOne.id}/password-reset-approve`, { method: 'POST' });
    assert.equal(anonymousApprove.status, 401);

    const userTwoNewCookies = getCookies(userTwoNewLogin);
    const userTwoNewBody = await userTwoNewLogin.json();
    const forbiddenApprove = await fetch(`${baseUrl}/api/users/${userOne.id}/password-reset-approve`, {
      method: 'POST',
      headers: {
        cookie: userTwoNewCookies,
        'x-csrf-token': userTwoNewBody.csrfToken,
      },
    });
    assert.equal(forbiddenApprove.status, 403);

    const pollWaiting = await fetch(`${baseUrl}/api/auth/password-reset-poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestToken: productionReset.requestToken }),
    });
    assert.equal(pollWaiting.status, 200);
    assert.equal((await pollWaiting.json()).status, 'waiting');

    const approveReset = await fetch(`${baseUrl}/api/users/${userOne.id}/password-reset-approve`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(approveReset.status, 200);
    assert.equal(approveReset.headers.get('cache-control'), 'no-store');

    const pollApproved = await fetch(`${baseUrl}/api/auth/password-reset-poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestToken: productionReset.requestToken }),
    });
    assert.equal(pollApproved.status, 200);
    assert.equal(pollApproved.headers.get('cache-control'), 'no-store');
    const pollApprovedBody = await pollApproved.json();
    assert.equal(pollApprovedBody.status, 'approved');
    assert.match(pollApprovedBody.token, /^[a-f0-9]{64}$/);

    const pollDelivered = await fetch(`${baseUrl}/api/auth/password-reset-poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestToken: productionReset.requestToken }),
    });
    assert.equal(pollDelivered.status, 200);
    const pollDeliveredBody = await pollDelivered.json();
    assert.equal(pollDeliveredBody.status, 'delivered');
    assert.equal(pollDeliveredBody.token, undefined);

    const pollInvalid = await fetch(`${baseUrl}/api/auth/password-reset-poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestToken: 'a'.repeat(64) }),
    });
    assert.equal(pollInvalid.status, 200);
    assert.equal((await pollInvalid.json()).status, 'none');

    const adminTokenReset = await passwordResetService.resetPasswordWithToken({
      token: pollApprovedBody.token,
      newPassword: 'admin-token-password',
      ip: null,
      userAgent: null,
    });
    assert.ok(adminTokenReset);
    assert.equal(await passwordResetRepository.findValidByTokenHash(hashToken(pollApprovedBody.token)), null);

    const expiredReset = await passwordResetService.requestReset(
      { username: 'user_one', ip: null, userAgent: null },
      { issueToken: false },
    );
    await pool.query(
      `UPDATE password_reset_requests
       SET requested_at = CURRENT_TIMESTAMP - INTERVAL '25 hours'
       WHERE user_id = $1 AND status = 'pending'`,
      [userOne.id],
    );

    const approveExpired = await fetch(`${baseUrl}/api/users/${userOne.id}/password-reset-approve`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(approveExpired.status, 404);

    const pollExpired = await fetch(`${baseUrl}/api/auth/password-reset-poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestToken: expiredReset.requestToken }),
    });
    assert.equal(pollExpired.status, 200);
    assert.equal((await pollExpired.json()).status, 'none');

    const rateLimitedForgot = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user_one' }),
    });
    assert.equal(rateLimitedForgot.status, 429);

    const calculation = await fetch(`${baseUrl}/api/motors/calculate/saw`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ ids: [motorA.id, motorB.id], bobot: { harga: 10 } }),
    });
    assert.equal(calculation.status, 200);
    const ranked = await calculation.json();
    assert.equal(ranked.length, 2);
    assert.ok(ranked.every((motor) => Number.isFinite(motor.vi)));
    assert.ok(ranked.every((motor) => typeof motor.reason === 'string' && motor.reason.length > 0));
    assert.equal(ranked[0].id, motorA.id);

    const allowedCors = await fetch(`${baseUrl}/health`, {
      headers: { origin: 'http://localhost:3001' },
    });
    assert.equal(allowedCors.status, 200);
    assert.equal(allowedCors.headers.get('access-control-allow-origin'), 'http://localhost:3001');
    assert.equal(allowedCors.headers.get('access-control-allow-credentials'), 'true');

    const blockedCors = await fetch(`${baseUrl}/health`, {
      headers: { origin: 'http://evil.example' },
    });
    assert.equal(blockedCors.status, 403);

    const deleted = await fetch(`${baseUrl}/api/motors/${createdMotor.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.equal(deleted.status, 200);

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(logout.status, 200);
    const logoutCookies = logout.headers.getSetCookie
      ? logout.headers.getSetCookie().join('; ')
      : logout.headers.get('set-cookie') || '';
    assert.match(logoutCookies, /sawmoto_admin=/);
    assert.match(logoutCookies, /Max-Age=0|Expires=/);

    const afterLogout = await fetch(`${baseUrl}/api/motors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMotor),
    });
    assert.equal(afterLogout.status, 401);

    const afterLogoutList = await fetch(`${baseUrl}/api/motors`, { headers: { cookie: cookies } });
    assert.equal(afterLogoutList.status, 401);

    await pool.query('TRUNCATE TABLE audit_logs, auth_sessions, password_reset_requests, motors, criteria, users RESTART IDENTITY CASCADE');

    await closePool();
    poolClosed = true;
    const unhealthy = await fetch(`${baseUrl}/health`);
    assert.equal(unhealthy.status, 503);
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (!poolClosed) await closePool();
  }
});
