import { describe, it, expect, beforeEach } from 'vitest';
import { resetDb, makeApp, pool, config, staffAgent, H } from './helpers.js';
import { saveSettings } from '../src/settings/service.js';

let clock, app, op;
beforeEach(async () => {
  await resetDb();
  await saveSettings(pool, config, { hosts: [{ name: 'Andi', department: 'IT' }] });
  clock = new Date('2026-12-18T02:00:00Z');
  app = makeApp({ now: () => clock });
  op = await staffAgent('operator', app);
});
const walkIn = (o = {}) => op.post('/api/staff/visits').set(H).send({ name: 'Budi Santoso', company: 'PT Maju', host: 'Andi', hostIsOther: false, purpose: 'Meeting', peopleCount: 1, ...o });

describe('operator', () => {
  it('checks in a walk-in without a phone', async () => {
    const res = await walkIn();
    expect(res.status).toBe(200);
    expect(res.body.visit).toMatchObject({ type: 'operator', enteredBy: 'Oki Operator', phone: null, name: 'Budi Santoso' });
  });
  it('checks in a returning visitor by id and updates details', async () => {
    const first = await walkIn({ phone: '0812 3456 7890' });
    const res = await walkIn({ visitorId: first.body.visit.visitorId, company: 'PT Baru' });
    expect(res.body.visit).toMatchObject({ visitorId: first.body.visit.visitorId, company: 'PT Baru' });
  });
  it('searches by name and by phone, ignoring 1-char queries', async () => {
    await walkIn({ phone: '0812 3456 7890' });
    expect((await op.get('/api/staff/visitors/search?q=bud')).body.items[0]).toMatchObject({ name: 'Budi Santoso', lastHost: 'Andi' });
    expect((await op.get('/api/staff/visitors/search?q=0812')).body.items).toHaveLength(1);
    expect((await op.get('/api/staff/visitors/search?q=b')).body.items).toEqual([]);
  });
  it('lists today in Jakarta time', async () => {
    clock = new Date('2026-12-17T16:50:00Z'); // 23:50 WIB on the 17th
    await walkIn({ name: 'Kemarin Orang' });
    clock = new Date('2026-12-17T17:10:00Z'); // 00:10 WIB on the 18th
    await walkIn({ name: 'Hari Ini' });
    const res = await op.get('/api/staff/visits/today');
    expect(res.body.items.map(v => v.name)).toEqual(['Hari Ini']);
  });
  it('cannot reach admin routes', async () => {
    expect((await op.get('/api/admin/visits')).status).toBe(403);
  });
});
