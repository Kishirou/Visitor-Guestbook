import { describe, it, expect } from 'vitest';
import { normalizePhone } from '../src/util/phone.js';
import { firstNameMatches } from '../src/util/names.js';
import { randomToken, sha256, encrypt, decrypt } from '../src/util/crypto.js';
import { localDate, dayRange, weekRange, monthRange } from '../src/util/time.js';
import { deviceSummary } from '../src/util/device.js';

const S = 'secret-secret-secret-secret-secret-1';
const TZ = 'Asia/Jakarta';

describe('normalizePhone', () => {
  it('handles 0, +62 and 8 prefixes', () => {
    expect(normalizePhone('0812-3456-7890')).toBe('6281234567890');
    expect(normalizePhone('+62 812 3456 7890')).toBe('6281234567890');
    expect(normalizePhone('81234567890')).toBe('6281234567890');
  });
  it('rejects too short', () => { expect(normalizePhone('12345')).toBeNull(); expect(normalizePhone('')).toBeNull(); });
});

describe('firstNameMatches', () => {
  it('matches first word case-insensitively', () => expect(firstNameMatches('budi', 'Budi Santoso')).toBe(true));
  it('rejects another first name', () => expect(firstNameMatches('Ani', 'Budi Santoso')).toBe(false));
  it('short names need full equality', () => { expect(firstNameMatches('Al', 'Al')).toBe(true); expect(firstNameMatches('Al', 'Al Rahman')).toBe(false); });
});

describe('crypto', () => {
  it('round-trips and rejects another secret', () => {
    expect(decrypt(encrypt('abc', S), S)).toBe('abc');
    expect(() => decrypt(encrypt('abc', S), S + 'x')).toThrow();
  });
  it('makes url-safe tokens and hex hashes', () => {
    expect(randomToken(32)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(sha256('a')).toHaveLength(64);
  });
});

describe('time in Jakarta', () => {
  it('00:30 WIB is the new day', () => expect(localDate(new Date('2026-12-17T17:30:00Z'), TZ)).toBe('2026-12-18'));
  it('day range starts at 17:00 UTC the day before', () => {
    const r = dayRange(new Date('2026-12-18T05:00:00Z'), TZ);
    expect(r.start.toISOString()).toBe('2026-12-17T17:00:00.000Z');
    expect(r.end.toISOString()).toBe('2026-12-18T17:00:00.000Z');
  });
  it('week starts Monday, month starts on the 1st', () => {
    expect(weekRange(new Date('2026-12-18T05:00:00Z'), TZ).start.toISOString()).toBe('2026-12-13T17:00:00.000Z');
    expect(monthRange(new Date('2026-12-18T05:00:00Z'), TZ).start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
  });
});

describe('deviceSummary', () => {
  it('names OS and browser', () => {
    expect(deviceSummary('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36')).toBe('Android · Chrome');
    expect(deviceSummary('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')).toBe('iPhone · Safari');
    expect(deviceSummary('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0')).toBe('Windows · Edge');
    expect(deviceSummary('')).toBeNull();
  });
});
