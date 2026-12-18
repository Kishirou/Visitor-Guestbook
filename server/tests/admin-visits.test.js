import { describe, it, expect, beforeEach } from 'vitest';
import ExcelJS from 'exceljs';
import { resetDb, makeApp, pool, config, staffAgent, H } from './helpers.js';
import { saveSettings } from '../src/settings/service.js';

let clock, app, admin;
beforeEach(async () => {
  await resetDb();
  await saveSettings(pool, config, { hosts: [{ name: 'Andi', department: 'IT' }, { name: 'Lama', department: 'Old' }] });
  clock = new Date('2026-12-18T02:00:00Z'); // Fri 18 Dec, 09:00 WIB
  app = makeApp({ now: () => clock });
  admin = await staffAgent('admin', app);
});
async function walkIn(o = {}, at) {
  if (at) { clock = new Date(at); admin = await staffAgent('admin', app); }
  return (await admin.post('/api/staff/visits').set(H).send({ name: 'Budi Santoso', company: 'PT Maju', host: 'Andi', hostIsOther: false,
    purpose: 'Meeting', peopleCount: 1, ...o })).body.visit;
}
const binary = (res, cb) => { const c = []; res.on('data', d => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); };

describe('visit log', () => {
  it('filters by date across midnight WIB, type and host text', async () => {
    await walkIn({ name: 'Kemarin' }, '2026-12-17T16:50:00Z');    // 17 Dec 23:50 WIB
    await walkIn({ name: 'Pagi', host: 'Lama' }, '2026-12-17T17:10:00Z'); // 18 Dec 00:10 WIB
    await saveSettings(pool, config, { hosts: [{ name: 'Andi', department: 'IT' }] }); // "Lama" removed from the list
    const day = await admin.get('/api/admin/visits?from=2026-12-18&to=2026-12-18');
    expect(day.body.items.map(v => v.name)).toEqual(['Pagi']);
    expect((await admin.get('/api/admin/visits?host=Lama')).body.total).toBe(1);
    expect((await admin.get('/api/admin/visits?type=self')).body.total).toBe(0);
    expect((await admin.get('/api/admin/visits?type=operator')).body.total).toBe(2);
  });
  it('treats % in the search as text', async () => {
    await walkIn();
    expect((await admin.get('/api/admin/visits?q=%25')).body.total).toBe(0);
    expect((await admin.get('/api/admin/visits?q=maju')).body.total).toBe(1);
  });
  it('edits with an audit record, even when the host left the list', async () => {
    const v = await walkIn({ host: 'Lama' });
    await saveSettings(pool, config, { hosts: [] });
    const res = await admin.patch(`/api/admin/visits/${v.id}`).set(H).send({ purpose: 'Interview', host: 'Lama' });
    expect(res.status).toBe(200); expect(res.body.visit.purpose).toBe('Interview');
    const [[a]] = await pool.query('SELECT * FROM audit_log');
    expect(a).toMatchObject({ action: 'edit_visit', target: `visit:${v.id}` });
    expect(a.before_json.purpose).toBe('Meeting'); expect(a.after_json.purpose).toBe('Interview');
  });
  it('deletes with an audit record', async () => {
    const v = await walkIn();
    expect((await admin.delete(`/api/admin/visits/${v.id}`).set(H)).status).toBe(200);
    expect((await admin.get('/api/admin/visits')).body.total).toBe(0);
    const [[a]] = await pool.query('SELECT action FROM audit_log');
    expect(a.action).toBe('delete_visit');
    expect((await admin.delete(`/api/admin/visits/${v.id}`).set(H)).status).toBe(404);
  });
  it('exports to Excel without formulas from visitor input', async () => {
    await walkIn({ name: '=HYPERLINK("x")' });
    const res = await admin.get('/api/admin/visits/export.xlsx').buffer(true).parse(binary);
    expect(res.headers['content-type']).toMatch(/spreadsheetml/);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(res.body);
    const ws = wb.worksheets[0];
    expect(ws.getRow(1).values).toContain('Name');
    expect(ws.getRow(2).getCell(2).value).toBe(`'=HYPERLINK("x")`);
  });
  it('counts today, this week and this month', async () => {
    await walkIn({}, '2026-12-01T03:00:00Z');   // this month
    await walkIn({}, '2026-12-15T03:00:00Z');   // Tue this week
    await walkIn({}, '2026-12-18T03:00:00Z');   // today
    expect((await admin.get('/api/admin/dashboard')).body).toEqual({ today: 1, week: 2, month: 3 });
  });
});
