import { describe, it, expect, beforeEach } from 'vitest';
import nodemailer from 'nodemailer';
import { resetDb, makeApp, pool, config, staffAgent, H } from './helpers.js';
import { saveSettings } from '../src/settings/service.js';
import { createMailer } from '../src/mail/mailer.js';

let app, admin, sent, failing;
beforeEach(async () => {
  await resetDb();
  await saveSettings(pool, config, { hosts: [{ name: 'Andi', department: 'IT' }], siteName: 'PT USC',
    smtp: { host: 'smtp.test', port: 587, secure: false, user: 'u', from: 'guestbook@usc.test', password: 'pw' } });
  sent = []; failing = false;
  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const mailer = createMailer({ pool, config, transportFactory: () => ({
    sendMail: async m => { if (failing) throw new Error('SMTP down'); const info = await stream.sendMail(m); sent.push({ m, raw: info.message.toString() }); return info; } }) });
  app = makeApp({ mailer });
  admin = await staffAgent('admin', app);
});
const invite = (o = {}) => admin.post('/api/admin/invitations').set(H).send({ name: 'Rina Tamu', company: 'PT Tamu', host: 'Andi',
  hostIsOther: false, purpose: 'Meeting', validFrom: '2026-12-18', validTo: '2026-12-18', email: 'rina@tamu.test', sendEmail: true, ...o });

describe('invitation email', () => {
  it('shows the card inline, attaches the PDF and includes the link', async () => {
    const res = await invite();
    expect(res.status).toBe(200);
    expect(res.body.invitation.emailSentAt).toBeTruthy();
    expect(sent).toHaveLength(1);
    const { m, raw } = sent[0];
    expect(m.to).toBe('rina@tamu.test');
    expect(m.from).toBe('guestbook@usc.test');
    expect(m.subject).toBe('Undangan kunjungan / Visit invitation — PT USC, 18 Des 2026');
    expect(m.html).toContain('cid:card');
    expect(m.html).toMatch(/http:\/\/localhost:8080\/i\/[A-Za-z0-9_-]{32}/);
    expect(m.text).toMatch(/http:\/\/localhost:8080\/i\/[A-Za-z0-9_-]{32}/);
    expect(m.attachments.map(a => [a.contentType, a.cid])).toEqual([['image/png', 'card'], ['application/pdf', undefined]]);
    expect(m.attachments[1].filename).toBe('Undangan-Rina-Tamu.pdf');
    expect(raw).toContain('Content-ID: <card>');
  });
  it('escapes HTML in names', async () => {
    await invite({ name: '<b>Rina</b>' });
    expect(sent[0].m.html).not.toContain('<b>Rina</b>');
  });
  it('keeps the invitation when SMTP fails', async () => {
    failing = true;
    const res = await invite();
    expect(res.status).toBe(502); expect(res.body.error).toBe('email_failed');
    const list = await admin.get('/api/admin/invitations');
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].emailSentAt).toBeNull();
  });
  it('resends, and refuses without an email', async () => {
    const r1 = await invite({ sendEmail: false });
    expect((await admin.post(`/api/admin/invitations/${r1.body.invitation.id}/resend`).set(H).send({})).status).toBe(200);
    expect(sent).toHaveLength(1);
    const r2 = await invite({ sendEmail: false, email: '' });
    const res = await admin.post(`/api/admin/invitations/${r2.body.invitation.id}/resend`).set(H).send({});
    expect(res.status).toBe(400); expect(res.body.error).toBe('no_email');
  });
  it('sends a test email', async () => {
    const res = await admin.post('/api/admin/settings/test-email').set(H).send({ to: 'me@usc.test' });
    expect(res.status).toBe(200);
    expect(sent[0].m.to).toBe('me@usc.test');
  });
});
