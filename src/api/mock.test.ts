import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  autoCheckin,
  checkin,
  createInvitation,
  forget,
  getPublicInvitation,
  getSite,
  login,
  lookupVisitor,
  resetMockState,
  scanInvitation,
  updateMyVisit,
  updateUser,
} from './mock';
import { ApiError } from './types';

test('getSite returns 5 hosts across 3 departments and purposes', async () => {
  resetMockState();
  const site = await getSite();
  assert.equal(site.hosts.length, 5);
  const depts = new Set(site.hosts.map((h) => h.department));
  assert.equal(depts.size, 3);
  assert.ok(site.purposes.includes('Meeting'));
});

test('visitor check-in, remember, auto-checkin, update, and forget flow', async () => {
  resetMockState();
  const initial = await autoCheckin();
  assert.equal(initial.status, 'unknown');

  await assert.rejects(
    () =>
      checkin({
        name: '',
        company: '',
        phone: '12',
        host: '',
        hostIsOther: false,
        purpose: '',
        peopleCount: 0,
        remember: true,
      }),
    (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 400);
      assert.equal(err.error, 'invalid');
      assert.ok(err.fields?.name);
      assert.ok(err.fields?.phone);
      return true;
    }
  );

  const res = await checkin({
    name: 'Eko Prasetyo',
    company: 'PT Baja Baru',
    phone: '081200001111',
    host: 'Hendra Wijaya',
    hostIsOther: false,
    purpose: 'Meeting',
    peopleCount: 2,
    remember: true,
  });
  assert.equal(res.status, 'checked_in');
  assert.equal(res.visit.type, 'self');
  assert.equal(res.visit.phone, '6281200001111');

  const updated = await updateMyVisit(res.visit.id, {
    host: 'Ratna Kusuma',
    hostIsOther: false,
    purpose: 'Contractor',
    peopleCount: 3,
  });
  assert.equal(updated.visit.host, 'Ratna Kusuma');
  assert.equal(updated.visit.peopleCount, 3);

  const auto = await autoCheckin();
  assert.equal(auto.status, 'already');
  assert.equal(auto.visit.id, res.visit.id);

  await forget();
  const afterForget = await autoCheckin();
  assert.equal(afterForget.status, 'unknown');
});

test('lookupVisitor finds existing visitor and prefills form', async () => {
  resetMockState();
  const hit = await lookupVisitor({
    phone: '081234567890',
    name: 'Budi',
    remember: false,
  });
  assert.equal(hit.found, true);
  if (hit.found) {
    assert.equal(hit.prefill.name, 'Budi Santoso');
    assert.equal(hit.prefill.company, 'PT Krakatau Engineering');
  }

  const miss = await lookupVisitor({
    phone: '089999999999',
    name: 'Nobody',
    remember: false,
  });
  assert.equal(miss.found, false);
});

test('invitation scan handles valid, URL, not_found, not_yet_valid, expired, cancelled, already_today', async () => {
  resetMockState();
  await login('operator', 'operator123');

  const pub = await getPublicInvitation('INV-WAIT-01');
  assert.equal(pub.status, 'waiting');

  const okScan = await scanInvitation('https://example.com/i/INV-WAIT-01');
  assert.equal(okScan.ok, true);
  if (okScan.ok) {
    assert.equal(okScan.visit.type, 'invited');
  }

  const secondScan = await scanInvitation('INV-WAIT-01');
  assert.equal(secondScan.ok, false);
  if (!secondScan.ok) assert.equal(secondScan.reason, 'already_today');

  const notYet = await scanInvitation('INV-WAIT-02');
  assert.equal(notYet.ok, false);
  if (!notYet.ok) assert.equal(notYet.reason, 'not_yet_valid');

  const expired = await scanInvitation('INV-EXP-01');
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.reason, 'expired');

  const cancelled = await scanInvitation('INV-CANC-01');
  assert.equal(cancelled.ok, false);
  if (!cancelled.ok) assert.equal(cancelled.reason, 'cancelled');

  const missing = await scanInvitation('UNKNOWN-CODE');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
});

test('admin user protection prevents demoting last active admin and createInvitation handles email_failed', async () => {
  resetMockState();
  await login('admin', 'admin123');

  await assert.rejects(
    () => updateUser(1, { active: false }),
    (err: unknown) => err instanceof ApiError && err.error === 'last_admin'
  );

  await assert.rejects(
    () =>
      createInvitation({
        name: 'Tamu Uji',
        company: 'PT Uji',
        email: 'fail@uji.co.id',
        host: 'Hendra Wijaya',
        hostIsOther: false,
        purpose: 'Meeting',
        validFrom: '2026-12-18',
        validTo: '2026-12-18',
        sendEmail: true,
      }),
    (err: unknown) =>
      err instanceof ApiError &&
      err.error === 'email_failed' &&
      Boolean(err.invitation)
  );
});
