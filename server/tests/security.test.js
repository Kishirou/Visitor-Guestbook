import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { resetDb, makeApp, pool, config, H } from './helpers.js';
import { saveSettings } from '../src/settings/service.js';

beforeEach(async () => { await resetDb(); await saveSettings(pool, config, { hosts: [{ name: 'Andi', department: 'IT' }], duplicateWindowMinutes: 0 }); });
const body = i => ({ name: `Tamu ${i}x`, company: '', phone: `0812000000${String(i).padStart(2, '0')}`, host: 'Andi', hostIsOther: false, purpose: 'Meeting', remember: true });

describe('rate limits', () => {
  it('limits check-ins to 20 per 10 minutes per IP', async () => {
    const app = makeApp();
    for (let i = 0; i < 20; i++) expect((await request(app).post('/api/public/checkin').send(body(i))).status).toBe(200);
    const res = await request(app).post('/api/public/checkin').send(body(21));
    expect(res.status).toBe(429); expect(res.body.error).toBe('rate_limited');
  });
  it('limits lookups to 10', async () => {
    const app = makeApp();
    for (let i = 0; i < 10; i++) await request(app).post('/api/public/lookup').send({ phone: '0812', name: 'x' });
    expect((await request(app).post('/api/public/lookup').send({ phone: '0812', name: 'x' })).status).toBe(429);
  });
  it('limits logins to 20', async () => {
    const app = makeApp();
    for (let i = 0; i < 20; i++) await request(app).post('/api/auth/login').set(H).send({ username: 'nobody', password: 'x' });
    expect((await request(app).post('/api/auth/login').set(H).send({ username: 'nobody', password: 'x' })).status).toBe(429);
  });
});

describe('headers and cookies', () => {
  it('sends security headers', async () => {
    const res = await request(makeApp()).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });
  it('lets the page show a logo from another web address (Settings → logo URL)', async () => {
    const res = await request(makeApp()).get('/api/health');
    const imgSrc = res.headers['content-security-policy'].split(';').find(d => d.trim().startsWith('img-src'));
    expect(imgSrc).toMatch(/\bhttps:/);
    expect(imgSrc).toMatch(/\bhttp:/);
  });
  it('marks the phone cookie Secure only on HTTPS', async () => {
    const plain = await request(makeApp()).post('/api/public/checkin').send(body(1));
    expect(plain.headers['set-cookie'].find(c => c.startsWith('gb_device'))).not.toMatch(/Secure/);
    const https = await request(makeApp({ config: { publicUrl: 'https://guest.test', isHttps: true } })).post('/api/public/checkin').send(body(2));
    expect(https.headers['set-cookie'].find(c => c.startsWith('gb_device'))).toMatch(/Secure/);
  });
});
