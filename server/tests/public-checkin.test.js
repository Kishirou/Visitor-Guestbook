import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { resetDb, makeApp, pool, config } from './helpers.js';
import { saveSettings } from '../src/settings/service.js';

const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const form = (o = {}) => ({ name: 'Budi Santoso', company: 'PT Maju', phone: '0812-3456-7890', host: 'Andi', hostIsOther: false,
  purpose: 'Meeting', peopleCount: 1, remember: true, ...o });
const cookieOf = (res, name) => (res.headers['set-cookie'] || []).find(c => c.startsWith(name + '='))?.split(';')[0];

let clock, app;
const at = iso => { clock = new Date(iso); };
beforeEach(async () => {
  await resetDb();
  await saveSettings(pool, config, { hosts: [{ name: 'Andi', department: 'IT' }, { name: 'Sari', department: 'HR' }] });
  at('2026-12-18T02:00:00Z');
  app = makeApp({ now: () => clock });
});
const checkin = (body, cookie) => { const r = request(app).post('/api/public/checkin').set('User-Agent', PIXEL); if (cookie) r.set('Cookie', cookie); return r.send(body); };
const auto = cookie => { const r = request(app).post('/api/public/checkin/auto'); if (cookie) r.set('Cookie', cookie); return r.send({}); };

describe('site info', () => {
  it('lists hosts and purposes', async () => {
    const res = await request(app).get('/api/public/site');
    expect(res.body).toMatchObject({ siteName: 'Visitor Guestbook', hosts: [{ name: 'Andi', department: 'IT' }, { name: 'Sari', department: 'HR' }] });
    expect(res.body.purposes).toContain('Meeting');
  });
});

describe('first check-in', () => {
  it('logs a self visit, remembers the phone and stores only a hash', async () => {
    const res = await checkin(form());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('checked_in');
    expect(res.body.visit).toMatchObject({ type: 'self', name: 'Budi Santoso', phone: '6281234567890', host: 'Andi', device: 'Android · Chrome' });
    expect(res.body.editableUntil).toBe('2026-12-18T02:15:00.000Z');
    const c = cookieOf(res, 'gb_device');
    expect(c).toBeTruthy();
    const [[d]] = await pool.query('SELECT token_hash FROM devices');
    expect(d.token_hash).toHaveLength(64);
    expect(c).not.toContain(d.token_hash);
  });
  it('does not remember when unticked', async () => {
    const res = await checkin(form({ remember: false }));
    expect(cookieOf(res, 'gb_device')).toBeUndefined();
  });
  it('validates name, phone and host', async () => {
    const res = await checkin(form({ name: 'A', phone: '12345', host: 'Nobody' }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('invalid');
    expect(Object.keys(res.body.fields)).toEqual(expect.arrayContaining(['name', 'phone', 'host']));
    const res2 = await checkin(form({ phone: undefined }));
    expect(res2.body.fields.phone).toBeTruthy();
  });
  it('accepts an Other host', async () => {
    const res = await checkin(form({ host: 'Pak Joko', hostIsOther: true }));
    expect(res.body.visit.host).toBe('Pak Joko');
  });
  it('treats a double tap as the same visit', async () => {
    const a = await checkin(form());
    at('2026-12-18T02:00:05Z');
    const b = await checkin(form());
    expect(b.body.status).toBe('already');
    expect(b.body.visit.id).toBe(a.body.visit.id);
    const [[n]] = await pool.query('SELECT COUNT(*) c FROM visits');
    expect(n.c).toBe(1);
  });
  it('a shared phone with another name makes a new visitor', async () => {
    await checkin(form());
    await checkin(form({ name: 'Ani Wijaya' }));
    const [[n]] = await pool.query('SELECT COUNT(*) c FROM visitors');
    expect(n.c).toBe(2);
  });
});

describe('returning check-in', () => {
  it('checks in instantly with the last host and purpose, and ignores a repeat scan', async () => {
    const first = await checkin(form({ purpose: 'Delivery', host: 'Sari' }));
    const c = cookieOf(first, 'gb_device');
    at('2026-12-19T01:00:00Z');
    const res = await auto(c);
    expect(res.body.status).toBe('checked_in');
    expect(res.body.visit).toMatchObject({ type: 'returning', host: 'Sari', purpose: 'Delivery' });
    at('2026-12-19T01:05:00Z');
    const again = await auto(c);
    expect(again.body.status).toBe('already');
    expect(again.body.visit.id).toBe(res.body.visit.id);
  });
  it('is unknown without a cookie or with a bad one', async () => {
    expect((await auto()).body).toEqual({ status: 'unknown' });
    expect((await auto('gb_device=nope')).body).toEqual({ status: 'unknown' });
  });
});

describe('change this visit', () => {
  it('allows the owner for 15 minutes only', async () => {
    const first = await checkin(form());
    const c = cookieOf(first, 'gb_device');
    const id = first.body.visit.id;
    at('2026-12-18T02:05:00Z');
    const ok = await request(app).patch(`/api/public/visits/${id}`).set('Cookie', c).send({ host: 'Sari', hostIsOther: false, purpose: 'Interview', peopleCount: 2 });
    expect(ok.status).toBe(200);
    expect(ok.body.visit).toMatchObject({ host: 'Sari', purpose: 'Interview', peopleCount: 2 });
    at('2026-12-18T02:16:00Z');
    const late = await request(app).patch(`/api/public/visits/${id}`).set('Cookie', c).send({ host: 'Andi', hostIsOther: false, purpose: 'Meeting', peopleCount: 1 });
    expect(late.status).toBe(409); expect(late.body.error).toBe('edit_window_closed');
  });
  it('refuses another phone', async () => {
    const first = await checkin(form());
    const other = await checkin(form({ name: 'Ani Wijaya', phone: '0813 0000 1111' }));
    const res = await request(app).patch(`/api/public/visits/${first.body.visit.id}`).set('Cookie', cookieOf(other, 'gb_device'))
      .send({ host: 'Sari', hostIsOther: false, purpose: 'Meeting', peopleCount: 1 });
    expect(res.status).toBe(403); expect(res.body.error).toBe('not_yours');
  });
  it('works without remember through the visit cookie', async () => {
    const first = await checkin(form({ remember: false }));
    const res = await request(app).patch(`/api/public/visits/${first.body.visit.id}`).set('Cookie', cookieOf(first, 'gb_visit'))
      .send({ host: 'Sari', hostIsOther: false, purpose: 'Meeting', peopleCount: 1 });
    expect(res.status).toBe(200);
  });
});

describe('forget and lookup', () => {
  it('forget removes the phone link', async () => {
    const c = cookieOf(await checkin(form()), 'gb_device');
    await request(app).post('/api/public/forget').set('Cookie', c).send({});
    const [[n]] = await pool.query('SELECT COUNT(*) c FROM devices');
    expect(n.c).toBe(0);
    expect((await auto(c)).body.status).toBe('unknown');
  });
  it('fills in only when phone and first name match', async () => {
    await checkin(form({ purpose: 'Delivery' }));
    const yes = await request(app).post('/api/public/lookup').send({ phone: '+62 812 3456 7890', name: 'budi', remember: true });
    expect(yes.body).toEqual({ found: true, prefill: { name: 'Budi Santoso', company: 'PT Maju', host: 'Andi', hostIsOther: false, purpose: 'Delivery' } });
    expect(cookieOf(yes, 'gb_device')).toBeTruthy();
    const no = await request(app).post('/api/public/lookup').send({ phone: '081234567890', name: 'Ani', remember: true });
    expect(no.body).toEqual({ found: false });
  });
});
