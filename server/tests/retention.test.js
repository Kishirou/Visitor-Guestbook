import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { resetDb, makeApp, pool } from './helpers.js';
import { runRetention } from '../src/jobs/retention.js';

const NOW = new Date('2026-12-18T02:00:00Z');
const daysAgo = n => new Date(NOW.getTime() - n * 864e5);
async function visitor(name, visitDays, withDevice = false) {
  const [p] = await pool.query("INSERT INTO visitors (name, company, phone, created_at) VALUES (?, '', '6281234567890', ?)", [name, daysAgo(200)]);
  for (const d of visitDays) await pool.query("INSERT INTO visits (visitor_id, checked_in_at, host, purpose, type) VALUES (?, ?, 'Andi', 'Meeting', 'self')", [p.insertId, daysAgo(d)]);
  if (withDevice) await pool.query("INSERT INTO devices (visitor_id, token_hash, created_at, last_seen_at) VALUES (?, SHA2(?,256), ?, ?)", [p.insertId, name, daysAgo(200), daysAgo(91)]);
  return p.insertId;
}
const count = async t => Number((await pool.query(`SELECT COUNT(*) c FROM ${t}`))[0][0].c);

describe('retention', () => {
  beforeEach(resetDb);
  it('deletes old visits and people left with none, with their phones', async () => {
    await visitor('Lama', [91], true);
    const keep = await visitor('Baru', [91, 89]);
    const out = await runRetention(pool, { now: NOW, retentionDays: 90 });
    expect(out).toMatchObject({ visits: 2, visitors: 1 });
    expect(await count('visits')).toBe(1);
    expect(await count('devices')).toBe(0);
    const [[v]] = await pool.query('SELECT id FROM visitors'); expect(v.id).toBe(keep);
  });
  it('a forgotten phone cookie stops working', async () => {
    await visitor('Lama', [91], true);
    await runRetention(pool, { now: NOW, retentionDays: 90 });
    const res = await request(makeApp()).post('/api/public/checkin/auto').set('Cookie', 'gb_device=Lama').send({});
    expect(res.body.status).toBe('unknown');
  });
  it('deletes old invitations and audit rows', async () => {
    await pool.query("INSERT INTO invitations (name, host, purpose, valid_from, valid_to, code_hash, code_enc, created_at) VALUES ('X','Andi','Meeting','2026-09-01','2026-09-01', REPEAT('a',64), 'x', ?)", [daysAgo(120)]);
    await pool.query("INSERT INTO audit_log (action, created_at) VALUES ('edit_visit', ?)", [daysAgo(100)]);
    const out = await runRetention(pool, { now: NOW, retentionDays: 90 });
    expect(out.invitations).toBe(1);
    expect(await count('audit_log')).toBe(0);
  });
  it('keeps everything when set to 0', async () => {
    await visitor('Lama', [400], true);
    await runRetention(pool, { now: NOW, retentionDays: 0 });
    expect(await count('visits')).toBe(1);
  });
});
