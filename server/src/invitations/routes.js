import { Router } from 'express';
import { z } from 'zod';
import { getSettings } from '../settings/service.js';
import { sha256 } from '../util/crypto.js';
import { localDate } from '../util/time.js';
import { httpError, parse, wrap } from '../errors.js';
import { tx } from '../db.js';
import { phoneField, visitFields, personFields, parseVisitBody, createVisit, findOrCreateVisitor } from '../visits/service.js';
import { drawCard, cardPdf, cardsTwoUpPdf } from '../cards/card.js';
import { newCode, parseScanned } from './codes.js';
import { INVITATION_SELECT, toInvitationDto, todayIn, cardInputFor } from './service.js';

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const optional = inner => z.union([z.literal(''), z.null(), inner]).optional().transform(v => v || null);

export async function getInvitation(pool, id) {
  const [rows] = await pool.query(`${INVITATION_SELECT} WHERE i.id = ?`, [id]);
  if (!rows[0]) throw httpError(404, 'not_found', 'Invitation not found');
  return rows[0];
}

const sendPdf = (res, buf, name) => res.type('application/pdf').set('Content-Disposition', `inline; filename="${name}"`).send(buf);
const safeName = s => s.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'Undangan';

// Hook for Task 9: set by app.js to send emails.
export function adminInvitationRoutes({ sendInvitation } = {}) {
  const r = Router();

  r.use(wrap(async (req, res, next) => {
    if (req.user.role === 'admin') return next();
    const s = await getSettings(req.app.locals.pool);
    if (!s.operatorsCanInvite) throw httpError(403, 'forbidden', 'You do not have access to this');
    next();
  }));

  r.get('/', wrap(async (req, res) => {
    const { pool } = req.app.locals;
    const today = todayIn(req.app.locals);
    const page = Math.max(1, Number(req.query.page) || 1), pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize) || 50));
    const q = String(req.query.q || '').trim();
    const where = q ? 'WHERE i.name LIKE ? OR i.company LIKE ? OR i.email LIKE ?' : '';
    const params = q ? Array(3).fill(`%${q.replace(/[\\%_]/g, c => '\\' + c)}%`) : [];
    const [rows] = await pool.query(`${INVITATION_SELECT} ${where} ORDER BY i.created_at DESC, i.id DESC`, params);
    let items = rows.map(row => toInvitationDto(row, today));
    if (req.query.status) items = items.filter(i => i.status === req.query.status);
    res.json({ items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length });
  }));

  r.post('/', wrap(async (req, res) => {
    const { pool, config, now } = req.app.locals;
    const settings = await getSettings(pool);
    const schema = z.object({ ...personFields, ...visitFields, email: optional(z.string().trim().email('Enter a valid email').max(254)),
      phone: optional(phoneField), validFrom: DATE, validTo: DATE, sendEmail: z.boolean().default(false) })
      .refine(b => b.validTo >= b.validFrom, { path: ['validTo'], message: 'Must be on or after the start date' })
      .refine(b => !b.sendEmail || b.email, { path: ['email'], message: 'Needed to send by email' });
    const b = parseVisitBody(schema, req.body, settings, parse);
    const { hash, enc } = newCode(config.appSecret);
    const [ins] = await pool.query(
      `INSERT INTO invitations (name, company, email, phone, host, purpose, valid_from, valid_to, code_hash, code_enc, created_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [b.name, b.company, b.email, b.phone, b.host, b.purpose, b.validFrom, b.validTo, hash, enc, req.user.id, now()]);
    if (b.sendEmail && sendInvitation) await sendInvitation(req, ins.insertId);
    res.json({ invitation: toInvitationDto(await getInvitation(pool, ins.insertId), todayIn(req.app.locals)) });
  }));

  r.post('/cards.pdf', wrap(async (req, res) => {
    const { pool, config } = req.app.locals;
    const { ids } = parse(z.object({ ids: z.array(z.number().int().positive()).min(1).max(200) }), req.body);
    const settings = await getSettings(pool);
    const rows = [];
    for (const id of ids) rows.push(await getInvitation(pool, id));
    sendPdf(res, await cardsTwoUpPdf(rows.map(r => cardInputFor(r, settings, config))), 'Undangan.pdf');
  }));

  r.post('/:id/cancel', wrap(async (req, res) => {
    const { pool } = req.app.locals;
    await getInvitation(pool, req.params.id);
    await pool.query("UPDATE invitations SET status = 'cancelled' WHERE id = ?", [req.params.id]);
    res.json({ invitation: toInvitationDto(await getInvitation(pool, req.params.id), todayIn(req.app.locals)) });
  }));

  if (sendInvitation) {
    r.post('/:id/resend', wrap(async (req, res) => {
      const { pool } = req.app.locals;
      const row = await getInvitation(pool, req.params.id);
      if (!row.email) throw httpError(400, 'no_email', 'This invitation has no email address');
      await sendInvitation(req, row.id);
      res.json({ invitation: toInvitationDto(await getInvitation(pool, row.id), todayIn(req.app.locals)) });
    }));
  }

  r.get('/:id/card.pdf', wrap(async (req, res) => {
    const { pool, config } = req.app.locals;
    const row = await getInvitation(pool, req.params.id);
    sendPdf(res, await cardPdf(cardInputFor(row, await getSettings(pool), config)), `Undangan-${safeName(row.name)}.pdf`);
  }));

  return r;
}

async function rowByCode(pool, code) {
  if (!code) return null;
  const [rows] = await pool.query(`${INVITATION_SELECT} WHERE i.code_hash = ?`, [sha256(code)]);
  return rows[0] || null;
}

export function publicInvitationRoutes() {
  const r = Router();
  const find = async (req) => {
    const row = await rowByCode(req.app.locals.pool, parseScanned(req.params.code));
    if (!row) throw httpError(404, 'not_found', 'Invitation not found');
    return row;
  };
  r.get('/:code', wrap(async (req, res) => {
    const row = await find(req);
    const d = toInvitationDto(row, todayIn(req.app.locals));
    const s = await getSettings(req.app.locals.pool);
    res.json({ name: d.name, company: d.company, host: d.host, purpose: d.purpose, validFrom: d.validFrom, validTo: d.validTo, status: d.status, siteName: s.siteName });
  }));
  r.get('/:code/card.png', wrap(async (req, res) => {
    const row = await find(req);
    res.type('image/png').set('Cache-Control', 'private, max-age=300')
      .send(await drawCard(cardInputFor(row, await getSettings(req.app.locals.pool), req.app.locals.config), { widthPx: 600 }));
  }));
  r.get('/:code/card.pdf', wrap(async (req, res) => {
    const row = await find(req);
    sendPdf(res, await cardPdf(cardInputFor(row, await getSettings(req.app.locals.pool), req.app.locals.config)), `Undangan-${safeName(row.name)}.pdf`);
  }));
  return r;
}

export function scanRoute() {
  return wrap(async (req, res) => {
    const { pool, now } = req.app.locals;
    const { code: raw } = parse(z.object({ code: z.string().max(500) }), req.body);
    const row = await rowByCode(pool, parseScanned(raw));
    if (!row) return res.json({ ok: false, reason: 'not_found' });
    const today = todayIn(req.app.locals);
    const invitation = toInvitationDto(row, today);
    const fail = reason => res.json({ ok: false, reason, invitation });
    if (row.status === 'cancelled') return fail('cancelled');
    if (today < invitation.validFrom) return fail('not_yet_valid');
    if (today > invitation.validTo) return fail('expired');
    const result = await tx(pool, async conn => {
      await conn.query('SELECT id FROM invitations WHERE id = ? FOR UPDATE', [row.id]);
      const [prev] = await conn.query('SELECT checked_in_at FROM visits WHERE invitation_id = ?', [row.id]);
      if (prev.some(p => localDate(p.checked_in_at, req.app.locals.config.appTz) === today)) return null;
      const visitorId = await findOrCreateVisitor(conn, { name: row.name, company: row.company, phone: row.phone, now: now() });
      return createVisit(conn, { visitorId, host: row.host, purpose: row.purpose, type: 'invited', enteredBy: req.user, invitationId: row.id, now: now() });
    });
    if (!result) return fail('already_today');
    res.json({ ok: true, visit: result, invitation: toInvitationDto(await getInvitation(pool, row.id), today) });
  });
}
