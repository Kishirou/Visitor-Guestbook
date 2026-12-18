import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { makeApp } from './helpers.js';

let app;
beforeAll(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-public-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>Guestbook</title>');
  fs.mkdirSync(path.join(dir, 'assets')); fs.writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log(1)');
  app = makeApp({ config: { publicDir: dir } });
});

describe('frontend serving', () => {
  it('serves files and falls back to index.html for app routes', async () => {
    expect((await request(app).get('/assets/app.js')).text).toContain('console.log');
    for (const p of ['/', '/i/abc', '/staff/scan', '/admin/visits']) {
      const res = await request(app).get(p);
      expect(res.status).toBe(200); expect(res.text).toContain('<title>Guestbook');
    }
  });
  it('keeps unknown API paths as JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404); expect(res.body.error).toBe('not_found');
  });
});
