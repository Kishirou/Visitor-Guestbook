import { type APIRequestContext, type Page, expect, request as pwRequest } from '@playwright/test';
import path from 'node:path';
import { createRequire } from 'node:module';

export const ADMIN_USER = process.env.E2E_ADMIN_USER ?? 'admin';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'admin12345';
export const unique = (label: string) => `${label} ${Date.now().toString(36).slice(-5)}`;
const H = { 'X-Requested-With': 'guestbook' };

export const ADMIN_STATE = 'e2e/.auth/admin.json';
export const OPERATOR_STATE = 'e2e/.auth/operator.json';

/** An API client signed in as admin (session saved by global-setup). */
export async function adminApi(): Promise<APIRequestContext> {
  return pwRequest.newContext({ baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8080', storageState: ADMIN_STATE });
}

/** Makes sure the site has a host and a "Meeting" purpose, and an operator account exists. `request` is signed in as admin. */
export async function ensureBasics(request: APIRequestContext) {
  const s = await (await request.get('/api/admin/settings')).json();
  const hosts = s.hosts.some((h: { name: string }) => h.name === 'Hendra Wijaya')
    ? s.hosts
    : [...s.hosts, { name: 'Hendra Wijaya', department: 'Produksi' }];
  const purposes = s.purposes.includes('Meeting') ? s.purposes : ['Meeting', ...s.purposes];
  const { passwordSet: _p, ...smtp } = s.smtp;
  await request.put('/api/admin/settings', { data: { ...s, hosts, purposes, smtp }, headers: H });
  await request.post('/api/admin/users', {
    data: { name: 'E2E Operator', username: 'e2e-operator', role: 'operator', password: 'operator-e2e-1' },
    headers: H,
  });
}

export const OPERATOR = { username: 'e2e-operator', password: 'operator-e2e-1' };

export async function createInvitation(name: string) {
  const request = await adminApi();
  const now = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const r = await request.post('/api/admin/invitations', {
    data: { name, company: 'PT E2E', host: 'Hendra Wijaya', hostIsOther: false, purpose: 'Meeting', validFrom: now, validTo: now, sendEmail: false },
    headers: H,
  });
  expect(r.ok()).toBeTruthy();
  const { invitation } = await r.json();
  await request.dispose();
  return { id: invitation.id as number, code: await invitationCode(invitation.id) };
}

/** Codes are only stored encrypted; read one back the way the server does. */
async function invitationCode(id: number): Promise<string> {
  const serverDir = path.resolve(process.cwd(), 'server');
  const req = createRequire(path.join(serverDir, 'package.json'));
  req('dotenv').config({ path: path.join(serverDir, '.env') });
  const mysql = req('mysql2/promise');
  const { decrypt } = await import(path.join(serverDir, 'src/util/crypto.js'));
  const c = await mysql.createConnection({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'off' ? undefined : { rejectUnauthorized: false },
  });
  const [rows] = await c.query('SELECT code_enc FROM invitations WHERE id = ?', [id]);
  await c.end();
  return decrypt(rows[0].code_enc, process.env.APP_SECRET);
}

export async function expectNoHorizontalScroll(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));
  expect(sw, `page is ${sw}px wide in a ${cw}px window`).toBeLessThanOrEqual(cw);
}
