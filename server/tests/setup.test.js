import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { loadConfig } from '../src/config.js';
import { resetDb, makeApp, pool } from './helpers.js';

describe('config', () => {
  it('requires APP_SECRET', () => {
    expect(() => loadConfig({})).toThrow('Missing APP_SECRET');
  });
  it('rejects a short APP_SECRET', () => {
    expect(() => loadConfig({ APP_SECRET: '0123456789', DB_PASSWORD: 'x' })).toThrow(/32/);
  });
});

describe('database and app', () => {
  beforeAll(resetDb);
  it('creates the nine tables', async () => {
    const [rows] = await pool.query(
      'SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ? ORDER BY t', ['guestbook_test']);
    expect(rows.map(r => r.t)).toEqual(['audit_log', 'devices', 'invitations', 'schema_version', 'settings', 'site_logo', 'users', 'visitors', 'visits']);
  });
  it('answers health', async () => {
    const res = await request(makeApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
