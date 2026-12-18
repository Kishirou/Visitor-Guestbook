import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { resetDb, makeApp, pool, staffAgent, H } from './helpers.js';

let app, admin;
beforeEach(async () => { await resetDb(); app = makeApp(); admin = await staffAgent('admin', app); });
const addUser = (o = {}) => admin.post('/api/admin/users').set(H).send({ name: 'Rudi', username: 'rudi', role: 'operator', password: 'password123', ...o });

describe('users', () => {
  it('creates, refuses duplicates, lists', async () => {
    expect((await addUser()).body.user).toMatchObject({ username: 'rudi', role: 'operator', active: true });
    expect((await addUser()).body.error).toBe('username_taken');
    expect((await admin.get('/api/admin/users')).body.items.map(u => u.username)).toEqual(['admin1', 'rudi']);
  });
  it('protects the last active admin', async () => {
    const [[me]] = await pool.query("SELECT id FROM users WHERE username='admin1'");
    const res = await admin.patch(`/api/admin/users/${me.id}`).set(H).send({ role: 'operator' });
    expect(res.status).toBe(400); expect(res.body.error).toBe('last_admin');
    expect((await admin.patch(`/api/admin/users/${me.id}`).set(H).send({ active: false })).body.error).toBe('last_admin');
  });
  it('resets a password', async () => {
    const id = (await addUser()).body.user.id;
    await admin.patch(`/api/admin/users/${id}`).set(H).send({ password: 'brandnew123' });
    expect((await request(app).post('/api/auth/login').set(H).send({ username: 'rudi', password: 'brandnew123' })).status).toBe(200);
  });
});

describe('settings', () => {
  it('validates, saves and shows hosts publicly', async () => {
    const s = (await admin.get('/api/admin/settings')).body;
    expect((await admin.put('/api/admin/settings').set(H).send({ ...s, retentionDays: -1 })).status).toBe(400);
    const saved = await admin.put('/api/admin/settings').set(H).send({ ...s, hosts: [{ name: 'Andi', department: 'IT' }], purposes: ['Meeting', 'Other'],
      smtp: { ...s.smtp, password: 'secret!' } });
    expect(saved.status).toBe(200);
    expect(saved.body.smtp.passwordSet).toBe(true);
    expect(JSON.stringify(saved.body)).not.toContain('secret!');
    const site = (await request(app).get('/api/public/site')).body;
    expect(site.hosts).toEqual([{ name: 'Andi', department: 'IT' }]);
    expect(site.purposes).toEqual(['Meeting', 'Other']);
    const [rows] = await pool.query("SELECT after_json FROM audit_log WHERE action='change_setting'");
    expect(rows).toHaveLength(1); expect(JSON.stringify(rows)).not.toContain('secret!');
  });
  it('makes the poster', async () => {
    const res = await admin.get('/api/admin/poster.pdf');
    expect(res.headers['content-type']).toBe('application/pdf');
  });
});
