import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { PDFDocument } from 'pdf-lib';
import { resetDb, makeApp, pool, config, staffAgent, H } from './helpers.js';
import { saveSettings } from '../src/settings/service.js';
import { parseScanned } from '../src/invitations/codes.js';

let clock, app, admin, op;
beforeEach(async () => {
  await resetDb();
  await saveSettings(pool, config, { hosts: [{ name: 'Andi', department: 'IT' }] });
  clock = new Date('2026-12-18T02:00:00Z'); // 09:00 WIB, 18 Dec
  app = makeApp({ now: () => clock });
  admin = await staffAgent('admin', app);
  op = await staffAgent('operator', app);
});
const invite = (o = {}, agent = admin) => agent.post('/api/admin/invitations').set(H).send({ name: 'Rina Tamu', company: 'PT Tamu', host: 'Andi',
  hostIsOther: false, purpose: 'Meeting', validFrom: '2026-12-18', validTo: '2026-12-18', sendEmail: false, ...o });
// The code only exists in the QR; tests read it back the way the app does.
async function codeOf(id) {
  const { decrypt } = await import('../src/util/crypto.js');
  const [[r]] = await pool.query('SELECT code_enc FROM invitations WHERE id = ?', [id]);
  return decrypt(r.code_enc, config.appSecret);
}
const scan = code => op.post('/api/staff/scan').set(H).send({ code });

describe('parseScanned', () => {
  it('accepts a bare code or a URL, trimming scanner newlines', () => {
    expect(parseScanned(' abcDEF_-123456789012345678901234\n')).toBe('abcDEF_-123456789012345678901234');
    expect(parseScanned('http://x.test/i/abcDEF_-123456789012345678901234')).toBe('abcDEF_-123456789012345678901234');
    expect(parseScanned('hello world')).toBeNull();
  });
});

describe('invitations', () => {
  it('stores only the hash and encrypted code', async () => {
    const res = await invite();
    expect(res.status).toBe(200);
    expect(res.body.invitation).toMatchObject({ name: 'Rina Tamu', status: 'waiting', email: null, validFrom: '2026-12-18' });
    const [[row]] = await pool.query('SELECT * FROM invitations');
    expect(row.code_hash).toHaveLength(64);
    expect(row.code_enc).not.toBe(await codeOf(row.id));
  });
  it('needs an email to send', async () => {
    const res = await invite({ sendEmail: true });
    expect(res.status).toBe(400); expect(res.body.fields.email).toBeTruthy();
  });
  it('rejects validTo before validFrom', async () => {
    expect((await invite({ validTo: '2026-12-17' })).status).toBe(400);
  });

  it('scan checks in once per day with the full URL', async () => {
    const { body } = await invite({ phone: '0812 1111 2222' });
    const code = await codeOf(body.invitation.id);
    const ok = await scan(`${config.publicUrl}/i/${code}`);
    expect(ok.body.ok).toBe(true);
    expect(ok.body.visit).toMatchObject({ type: 'invited', name: 'Rina Tamu', enteredBy: 'Oki Operator', invitationId: body.invitation.id, phone: '6281211112222' });
    const again = await scan(code);
    expect(again.body).toMatchObject({ ok: false, reason: 'already_today' });
    const list = await admin.get('/api/admin/invitations');
    expect(list.body.items[0].status).toBe('used');
  });
  it('refuses early, late, cancelled and unknown codes', async () => {
    const tomorrow = await invite({ validFrom: '2026-12-19', validTo: '2026-12-19' });
    expect((await scan(await codeOf(tomorrow.body.invitation.id))).body.reason).toBe('not_yet_valid');
    const past = await invite({ validFrom: '2026-12-10', validTo: '2026-12-17' });
    expect((await scan(await codeOf(past.body.invitation.id))).body.reason).toBe('expired');
    const c = await invite();
    await admin.post(`/api/admin/invitations/${c.body.invitation.id}/cancel`).set(H).send({});
    expect((await scan(await codeOf(c.body.invitation.id))).body.reason).toBe('cancelled');
    expect((await scan('x'.repeat(32))).body).toEqual({ ok: false, reason: 'not_found' });
  });
  it('a two-day invitation works again on day 2, and day starts at midnight WIB', async () => {
    const { body } = await invite({ validTo: '2026-12-19' });
    const code = await codeOf(body.invitation.id);
    expect((await scan(code)).body.ok).toBe(true);
    clock = new Date('2026-12-18T17:30:00Z'); // 00:30 WIB on the 19th (8-hour session expired: log in again)
    op = await staffAgent('operator', app);
    expect((await scan(code)).body.ok).toBe(true);
  });

  it('serves the card publicly and PDFs to staff', async () => {
    const { body } = await invite();
    const code = await codeOf(body.invitation.id);
    const view = await request(app).get(`/api/public/invitations/${code}`);
    expect(view.body).toMatchObject({ name: 'Rina Tamu', host: 'Andi', status: 'waiting', siteName: 'Visitor Guestbook' });
    expect((await request(app).get(`/api/public/invitations/${code}/card.png`)).headers['content-type']).toBe('image/png');
    expect((await request(app).get(`/api/public/invitations/nope/card.png`)).status).toBe(404);
    const pdf = await admin.get(`/api/admin/invitations/${body.invitation.id}/card.pdf`).buffer(true).parse(binary);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    const ids = [body.invitation.id, (await invite()).body.invitation.id, (await invite()).body.invitation.id];
    const many = await admin.post('/api/admin/invitations/cards.pdf').set(H).send({ ids }).buffer(true).parse(binary);
    expect((await PDFDocument.load(many.body)).getPageCount()).toBe(2);
  });

  it('operators can invite only when the setting allows it', async () => {
    expect((await invite({}, op)).status).toBe(403);
    await saveSettings(pool, config, { operatorsCanInvite: true });
    expect((await invite({}, op)).status).toBe(200);
  });
});

function binary(res, cb) { const c = []; res.on('data', d => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); }
