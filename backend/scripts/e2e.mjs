/**
 * End-to-end API check. No credentials and no network required:
 *
 *   npm run test:e2e
 *
 * It starts the mock Paystack provider and the real Express app against a
 * throwaway data directory, then exercises registration, invite codes, the
 * full M-Pesa charge lifecycle, both webhook paths, admin tooling and profile
 * changes. Exits non-zero if any check fails.
 */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(here, '..');

const PORT = Number(process.env.E2E_PORT ?? 4100);
const MOCK_PORT = Number(process.env.E2E_MOCK_PORT ?? 4999);
const BASE = `http://127.0.0.1:${PORT}/api`;
const SECRET = 'sk_test_e2e';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chamapay-e2e-'));

let pass = 0;
let fail = 0;

function check(name, condition, extra = '') {
  if (condition) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${name} ${extra}`);
  }
}

async function call(pathname, { method = 'GET', token, body, headers } = {}) {
  const res = await fetch(BASE + pathname, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function waitFor(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

const mock = spawn(process.execPath, [path.join(here, 'mock-paystack.mjs')], {
  env: { ...process.env, MOCK_PAYSTACK_PORT: String(MOCK_PORT) },
  stdio: 'ignore',
});

const server = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
  cwd: backendRoot,
  env: {
    ...process.env,
    PORT: String(PORT),
    JWT_SECRET: 'e2e-secret',
    PAYSTACK_SECRET_KEY: SECRET,
    PAYSTACK_BASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
    CHAMAPAY_DATA_DIR: dataDir,
    CORS_ORIGINS: '*',
  },
  stdio: 'ignore',
});

async function cleanup() {
  server.kill();
  mock.kill();
  fs.rmSync(dataDir, { recursive: true, force: true });
}

try {
  const ready = await waitFor(`${BASE}/health`);
  if (!ready) throw new Error(`API did not become ready on ${BASE}`);

  const future = new Date(Date.now() + 14 * 86400000).toISOString();
  const past = new Date(Date.now() - 86400000).toISOString();

  // --- health ---
  const health = await call('/health');
  check('health reports payments configured', health.status === 200 && health.data.payments === 'configured');

  // --- auth ---
  const admin = await call('/auth/login', {
    method: 'POST',
    body: { phone: '0712 345 678', password: 'admin123' },
  });
  check('seed account login', admin.status === 200 && Boolean(admin.data.token));

  const member = await call('/auth/login', {
    method: 'POST',
    body: { phone: '0723 456 789', password: 'member123' },
  });
  check('second seed account login', member.status === 200 && Boolean(member.data.token));

  const phone = `2547${String(Date.now()).slice(-8)}`;
  const reg = await call('/auth/register', {
    method: 'POST',
    body: { name: 'E2E Member', phone, password: 'password123' },
  });
  check('register creates an account', reg.status === 201 && Boolean(reg.data.token));
  const newMember = reg.data.token;

  const dup = await call('/auth/register', {
    method: 'POST',
    body: { name: 'Dup', phone, password: 'password123' },
  });
  check('register rejects a duplicate phone', dup.status === 409);

  const weak = await call('/auth/register', {
    method: 'POST',
    body: { name: 'Weak', phone: '254799000009', password: 'short' },
  });
  check('register rejects a short password', weak.status === 400);

  // --- memberships ---
  const empty = await call('/events', { token: newMember });
  check('new member sees no events', empty.status === 200 && empty.data.length === 0);

  const created = await call('/events', {
    method: 'POST',
    token: admin.data.token,
    body: { title: 'E2E Harambee', targetKes: 100000, deadline: future, organizerName: 'E2E Admin' },
  });
  check('admin creates an event with an invite code', created.status === 201 && /^CP-/.test(created.data.inviteCode));
  const eventId = created.data.id;

  const blocked = await call(`/events/${eventId}`, { token: newMember });
  check('member cannot read an unjoined event', blocked.status === 403);

  const join = await call('/events/join', {
    method: 'POST',
    token: newMember,
    body: { inviteCode: created.data.inviteCode.toLowerCase() },
  });
  check('join redeems a case-insensitive invite code', join.status === 200 && join.data.event.id === eventId);

  const joinAgain = await call('/events/join', {
    method: 'POST',
    token: newMember,
    body: { inviteCode: created.data.inviteCode },
  });
  check('joining twice reports alreadyJoined', joinAgain.status === 200 && joinAgain.data.alreadyJoined === true);

  const badJoin = await call('/events/join', {
    method: 'POST',
    token: newMember,
    body: { inviteCode: 'CP-NOPE99' },
  });
  check('unknown invite code returns 404', badJoin.status === 404);

  // --- payments ---
  const contribution = await call(`/events/${eventId}/contributions`, {
    method: 'POST',
    token: newMember,
    body: { contributorName: 'E2E Member', phone, amountKes: 5000 },
  });
  check('contribution starts pending', contribution.status === 201 && contribution.data.status === 'pending');
  const contributionId = contribution.data.id;

  const config = await call('/payments/config', { token: newMember });
  check('payment config is enabled', config.status === 200 && config.data.configured === true);

  const initiated = await call('/payments/mpesa/initiate', {
    method: 'POST',
    token: newMember,
    body: { contributionId },
  });
  check(
    'initiate sends the STK push',
    initiated.status === 200 &&
      initiated.data.reference.startsWith('CP-') &&
      Boolean(initiated.data.displayText),
  );

  const notMine = await call('/payments/mpesa/initiate', {
    method: 'POST',
    token: member.data.token,
    body: { contributionId },
  });
  check("another member cannot initiate someone else's contribution", notMine.status === 403);

  const verified = await call('/payments/mpesa/verify', {
    method: 'POST',
    token: newMember,
    body: { contributionId },
  });
  check(
    'verify confirms with the provider receipt',
    verified.status === 200 && verified.data.status === 'success' && verified.data.receipt === 'RCT-E2E-1',
  );

  const afterVerify = await call(`/contributions/${contributionId}`, { token: newMember });
  check(
    'contribution is confirmed after verify',
    afterVerify.data.status === 'success' && afterVerify.data.mpesaReceipt === 'RCT-E2E-1',
  );

  // --- webhooks ---
  const second = await call(`/events/${eventId}/contributions`, {
    method: 'POST',
    token: newMember,
    body: { contributorName: 'Webhook Tester', phone, amountKes: 2500 },
  });
  const secondInit = await call('/payments/mpesa/initiate', {
    method: 'POST',
    token: newMember,
    body: { contributionId: second.data.id },
  });
  check('second charge initiated', secondInit.status === 200);

  const hookBody = JSON.stringify({
    event: 'charge.success',
    data: {
      reference: secondInit.data.reference,
      status: 'success',
      amount: 250000,
      receipt_number: 'RCT-HOOK-1',
      paid_at: new Date().toISOString(),
    },
  });
  const signature = crypto.createHmac('sha512', SECRET).update(hookBody).digest('hex');

  const badSig = await call('/payments/mpesa/webhook', {
    method: 'POST',
    body: JSON.parse(hookBody),
    headers: { 'x-paystack-signature': 'deadbeef' },
  });
  check('webhook rejects a bad signature', badSig.status === 401);

  const hook = await call('/payments/mpesa/webhook', {
    method: 'POST',
    body: JSON.parse(hookBody),
    headers: { 'x-paystack-signature': signature },
  });
  check('webhook confirms the charge', hook.status === 200 && hook.data.outcome.status === 'success');

  const replay = await call('/payments/mpesa/webhook', {
    method: 'POST',
    body: JSON.parse(hookBody),
    headers: { 'x-paystack-signature': signature },
  });
  check('webhook replay is idempotent', replay.status === 200 && replay.data.outcome.status === 'ignored');

  const mismatchBody = JSON.stringify({
    event: 'charge.success',
    data: { reference: secondInit.data.reference, status: 'success', amount: 100 },
  });
  const mismatch = await call('/payments/mpesa/webhook', {
    method: 'POST',
    body: JSON.parse(mismatchBody),
    headers: {
      'x-paystack-signature': crypto.createHmac('sha512', SECRET).update(mismatchBody).digest('hex'),
    },
  });
  check('webhook refuses an amount mismatch', mismatch.status === 200 && mismatch.data.outcome.status === 'ignored');

  // --- admin tooling ---
  const patched = await call(`/events/${eventId}`, {
    method: 'PATCH',
    token: admin.data.token,
    body: { title: 'E2E Harambee (edited)', targetKes: 50000 },
  });
  check(
    'admin edits an event',
    patched.status === 200 && patched.data.title === 'E2E Harambee (edited)' && patched.data.targetKes === 50000,
  );

  const forbiddenPatch = await call(`/events/${eventId}`, {
    method: 'PATCH',
    token: newMember,
    body: { title: 'Nope' },
  });
  check('non-organisers cannot edit events', forbiddenPatch.status === 403);

  const pastDeadline = await call('/events', {
    method: 'POST',
    token: admin.data.token,
    body: { title: 'Late', deadline: past },
  });
  check('event creation rejects a past deadline', pastDeadline.status === 400);

  const closed = await call(`/events/${eventId}`, {
    method: 'PATCH',
    token: admin.data.token,
    body: { isOpen: false },
  });
  check('admin closes the event', closed.status === 200 && closed.data.isOpen === false);

  const rejected = await call(`/events/${eventId}/contributions`, {
    method: 'POST',
    token: newMember,
    body: { contributorName: 'E2E Member', phone, amountKes: 100 },
  });
  check('closed event refuses contributions', rejected.status === 409);

  const manual = await call(`/events/${eventId}/contributions/manual`, {
    method: 'POST',
    token: admin.data.token,
    body: { contributorName: 'Cash Person', amountKes: 3000, method: 'cash', reference: 'SLIP-1' },
  });
  check(
    'admin records a manual contribution',
    manual.status === 201 && manual.data.status === 'success' && manual.data.isManual === true,
  );

  const voided = await call(`/contributions/${second.data.id}/void`, {
    method: 'POST',
    token: admin.data.token,
    body: { reason: 'E2E reversal' },
  });
  check(
    'admin voids a contribution',
    voided.status === 200 && voided.data.status === 'reversed' && voided.data.voidReason === 'E2E reversal',
  );

  const ledger = await call(`/events/${eventId}/contributions`, { token: admin.data.token });
  const reversedRow = ledger.data.find((row) => row.id === second.data.id);
  check('voided row stays in the ledger', Boolean(reversedRow) && reversedRow.status === 'reversed');

  const reconcile = await call('/payments/mpesa/reconcile', {
    method: 'POST',
    token: admin.data.token,
    body: { eventId },
  });
  check('admin reconcile sweep completes', reconcile.status === 200 && typeof reconcile.data.checked === 'number');

  // --- profile ---
  const renamed = await call('/auth/me', {
    method: 'PATCH',
    token: newMember,
    body: { name: 'E2E Member Renamed' },
  });
  check('member edits their name', renamed.status === 200 && renamed.data.name === 'E2E Member Renamed');

  const badChange = await call('/auth/password', {
    method: 'PATCH',
    token: newMember,
    body: { currentPassword: 'wrong', newPassword: 'newpassword123' },
  });
  check('password change rejects a wrong current password', badChange.status === 401);

  const changed = await call('/auth/password', {
    method: 'PATCH',
    token: newMember,
    body: { currentPassword: 'password123', newPassword: 'newpassword123' },
  });
  check('member changes their password', changed.status === 200);

  const relogin = await call('/auth/login', {
    method: 'POST',
    body: { phone, password: 'newpassword123' },
  });
  check('new password works on login', relogin.status === 200);

  // --- cleanup path ---
  const deleted = await call(`/events/${eventId}`, { method: 'DELETE', token: admin.data.token });
  check('admin deletes the event', deleted.status === 200);

  const gone = await call(`/events/${eventId}`, { token: admin.data.token });
  check('deleted event is gone', gone.status === 404);
} catch (error) {
  fail += 1;
  console.error(`FAIL  ${error instanceof Error ? error.message : String(error)}`);
} finally {
  await cleanup();
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
