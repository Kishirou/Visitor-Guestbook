import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { resetDb, pool, config, makeApp, staffAgent, H } from './helpers.js';
import { getSettings, saveSettings, getSmtpSecret } from '../src/settings/service.js';
import { hashPassword, checkPassword } from '../src/auth/password.js';

describe('settings', () => {
  beforeEach(resetDb);
  it('returns defaults on a fresh database', async () => {
    const s = await getSettings(pool);
    expect(s).toMatchObject({ siteName: 'Visitor Guestbook', logoUrl: null, retentionDays: 90, duplicateWindowMinutes: 10,
      operatorsCanInvite: false, hosts: [], purposes: ['Meeting', 'Delivery', 'Interview', 'Contractor', 'Other'] });
    expect(s.smtp.passwordSet).toBe(false);
  });
  it('saves a partial change', async () => {
    await saveSettings(pool, config, { retentionDays: 30 });
    expect((await getSettings(pool)).retentionDays).toBe(30);
  });
  it('keeps the SMTP password when not resent, and never returns it', async () => {
    await saveSettings(pool, config, { smtp: { host: 'smtp.x', port: 587, secure: false, user: 'u', from: 'a@x', password: 'pw1' } });
    await saveSettings(pool, config, { smtp: { host: 'smtp.y', port: 587, secure: false, user: 'u', from: 'a@x' } });
    const s = await getSettings(pool);
    expect(s.smtp).toMatchObject({ host: 'smtp.y', passwordSet: true });
    expect(JSON.stringify(s)).not.toContain('pw1');
    expect(await getSmtpSecret(pool, config)).toEqual({ password: 'pw1' });
  });
});

describe('passwords', () => {
  it('hashes and checks', async () => {
    const h = await hashPassword('rahasia123');
    expect(await checkPassword('rahasia123', h)).toBe(true);
    expect(await checkPassword('salah', h)).toBe(false);
  });
});

describe('logo upload', () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);
  beforeEach(resetDb);
  const admin = async () => ({ agent: await staffAgent('admin') });
  it('has no logo at first', async () => {
    const res = await request(makeApp()).get('/api/public/logo');
    expect(res.status).toBe(404);
  });
  it('stores an uploaded PNG, serves it, and removes it', async () => {
    const { agent } = await admin();
    const put = await agent.put('/api/admin/settings/logo').set(H).set('Content-Type', 'image/png').send(png);
    expect(put.status).toBe(200);
    expect(put.body.logoUrl).toMatch(/^\/api\/public\/logo\?v=\d+$/);
    const got = await agent.get('/api/public/logo');
    expect(got.status).toBe(200);
    expect(got.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(got.body, png)).toBe(0);
    const site = await agent.get('/api/public/site');
    expect(site.body.logoUrl).toBe(put.body.logoUrl);
    const del = await agent.delete('/api/admin/settings/logo').set(H);
    expect(del.status).toBe(200);
    expect(del.body.logoUrl).toBeNull();
    expect((await agent.get('/api/public/logo')).status).toBe(404);
  });
  it('rejects files that are not PNG, JPG or WebP, even when labelled as images', async () => {
    const { agent } = await admin();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
    const res = await agent.put('/api/admin/settings/logo').set(H).set('Content-Type', 'image/png').send(svg);
    expect(res.status).toBe(400);
  });
  it('rejects files over 1 MB', async () => {
    const { agent } = await admin();
    const big = Buffer.concat([png, Buffer.alloc(1024 * 1024 + 10)]);
    const res = await agent.put('/api/admin/settings/logo').set(H).set('Content-Type', 'image/png').send(big);
    expect(res.status).toBe(413);
  });
  it('is admin only', async () => {
    const res = await request(makeApp()).put('/api/admin/settings/logo').set(H).set('Content-Type', 'image/png').send(png);
    expect([401, 403]).toContain(res.status);
  });
});
