import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  extractInvitationCode,
  formatDateRange,
  formatWibDateTime,
  formatWibTime,
  isWithinEditWindow,
  normalizePhone,
} from './format';

test('formatWibDateTime formats ISO UTC in Asia/Jakarta 24-hour format', () => {
  const iso = '2026-12-18T02:47:00.000Z';
  assert.equal(formatWibDateTime(iso, 'id'), '18 Des 2026, 09:47');
  assert.equal(formatWibDateTime(iso, 'en'), '18 Dec 2026, 09:47');
  assert.equal(formatWibTime(iso), '09:47');
});

test('formatDateRange handles single day and multi-day ranges', () => {
  assert.equal(formatDateRange('2026-12-18', '2026-12-18', 'id'), '18 Des 2026');
  assert.equal(formatDateRange('2026-12-18', '2026-12-20', 'en'), '18 Dec – 20 Dec 2026');
  assert.equal(formatDateRange('2026-12-30', '2027-01-02', 'id'), '30 Des 2026 – 2 Jan 2027');
});

test('normalizePhone normalizes Indonesian phone prefixes to 62...', () => {
  assert.equal(normalizePhone('0812-3456-7890'), '6281234567890');
  assert.equal(normalizePhone('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizePhone('81234567890'), '6281234567890');
});

test('extractInvitationCode extracts code from bare string or full URL', () => {
  assert.equal(extractInvitationCode('INV-WAIT-01'), 'INV-WAIT-01');
  assert.equal(
    extractInvitationCode('https://guestbook.example.com/i/INV-WAIT-01?src=qr'),
    'INV-WAIT-01'
  );
  assert.equal(extractInvitationCode('/i/INV-WAIT-03'), 'INV-WAIT-03');
});

test('isWithinEditWindow checks timestamp boundary', () => {
  const now = Date.UTC(2026, 11, 18, 3, 0, 0);
  assert.equal(isWithinEditWindow('2026-12-18T03:15:00.000Z', now), true);
  assert.equal(isWithinEditWindow('2026-12-18T02:59:00.000Z', now), false);
  assert.equal(isWithinEditWindow(null, now), false);
});
