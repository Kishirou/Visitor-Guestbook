import { request, type FullConfig } from '@playwright/test';
import fs from 'node:fs';
import { ADMIN_PASSWORD, ADMIN_USER, OPERATOR, ensureBasics } from './helpers';

// Logs in once per run (the server allows 20 logins per 10 minutes per address) and saves the sessions.
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]!.use.baseURL!;
  fs.mkdirSync('e2e/.auth', { recursive: true });
  const H = { 'X-Requested-With': 'guestbook' };

  const admin = await request.newContext({ baseURL });
  const r = await admin.post('/api/auth/login', { data: { username: ADMIN_USER, password: ADMIN_PASSWORD }, headers: H });
  if (!r.ok()) throw new Error(`Admin login failed (${r.status()}): set E2E_ADMIN_USER and E2E_ADMIN_PASSWORD`);
  await ensureBasics(admin);
  await admin.storageState({ path: 'e2e/.auth/admin.json' });

  const op = await request.newContext({ baseURL });
  const r2 = await op.post('/api/auth/login', { data: OPERATOR, headers: H });
  if (!r2.ok()) throw new Error(`Operator login failed (${r2.status()})`);
  await op.storageState({ path: 'e2e/.auth/operator.json' });

  await admin.dispose();
  await op.dispose();
}
