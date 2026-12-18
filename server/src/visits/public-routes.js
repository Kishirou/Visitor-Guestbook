import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getSettings } from '../settings/service.js';
import { randomToken, sha256 } from '../util/crypto.js';
import { deviceSummary } from '../util/device.js';
import { normalizePhone } from '../util/phone.js';
import { httpError, parse, wrap } from '../errors.js';
import { tx } from '../db.js';
import { createVisit, findRecentVisit, findOrCreateVisitor, findVisitorByPhoneAndName, getVisit, parseVisitBody,
  phoneField, visitFields, personFields } from './service.js';

const EDIT_MINUTES = 15;
const YEAR_MS = 365 * 24 * 3600 * 1000;
const editableUntil = v => new Date(new Date(v.checkedInAt).getTime() + EDIT_MINUTES * 60000).toISOString();
const reply = (res, status, visit) => res.json({ status, visit, editableUntil: editableUntil(visit) });
const visitMac = (id, secret) => crypto.createHmac('sha256', secret).update('visit:' + id).digest('base64url');

function cookieOpts(config, maxAge) {
  return { httpOnly: true, sameSite: 'lax', secure: config.isHttps, path: '/', ...(maxAge ? { maxAge } : {}) };
}

async function deviceFromCookie(conn, req) {
  const t = req.cookies?.gb_device;
  if (!t) return null;
  const [rows] = await conn.query('SELECT * FROM devices WHERE token_hash = ?', [sha256(t)]);
  return rows[0] || null;
}

async function rememberDevice(conn, req, res, visitorId, now) {
  const current = await deviceFromCookie(conn, req);
  if (current && current.visitor_id === visitorId) return current.id;
  if (current) await conn.query('DELETE FROM devices WHERE id = ?', [current.id]);
  const token = randomToken(32);
  const [r] = await conn.query('INSERT INTO devices (visitor_id, token_hash, device, created_at, last_seen_at) VALUES (?,?,?,?,?)',
    [visitorId, sha256(token), deviceSummary(req.get('user-agent')), now, now]);
  res.cookie('gb_device', token, cookieOpts(req.app.locals.config, YEAR_MS));
  return r.insertId;
}

function setVisitCookie(req, res, visit) {
  res.cookie('gb_visit', `${visit.id}.${visitMac(visit.id, req.app.locals.config.appSecret)}`, cookieOpts(req.app.locals.config, EDIT_MINUTES * 60000));
}

export function publicRoutes() {
  const r = Router();

  r.get('/site', wrap(async (req, res) => {
    const s = await getSettings(req.app.locals.pool);
    res.json({ siteName: s.siteName, logoUrl: s.logoUrl, hosts: s.hosts, purposes: s.purposes });
  }));

  r.post('/checkin/auto', wrap(async (req, res) => {
    const { pool, now } = req.app.locals;
    const settings = await getSettings(pool);
    const out = await tx(pool, async conn => {
      const d = await deviceFromCookie(conn, req);
      if (!d) return null;
      const [[p]] = await conn.query('SELECT * FROM visitors WHERE id = ?', [d.visitor_id]);
      if (!p?.last_host) return null;
      await conn.query('UPDATE devices SET last_seen_at = ? WHERE id = ?', [now(), d.id]);
      const recent = await findRecentVisit(conn, p.id, settings.duplicateWindowMinutes, now());
      if (recent) return ['already', recent];
      return ['checked_in', await createVisit(conn, { visitorId: p.id, host: p.last_host, hostIsOther: Boolean(p.last_host_is_other),
        purpose: p.last_purpose, type: 'returning', deviceId: d.id, device: deviceSummary(req.get('user-agent')), now: now() })];
    });
    if (!out) return res.json({ status: 'unknown' });
    setVisitCookie(req, res, out[1]);
    reply(res, out[0], out[1]);
  }));

  r.post('/checkin', wrap(async (req, res) => {
    const { pool, now } = req.app.locals;
    const settings = await getSettings(pool);
    const b = parseVisitBody(z.object({ ...personFields, phone: phoneField, ...visitFields, remember: z.boolean().default(true) }), req.body, settings, parse);
    const [status, visit] = await tx(pool, async conn => {
      const visitorId = await findOrCreateVisitor(conn, { name: b.name, company: b.company, phone: b.phone, now: now() });
      const deviceId = b.remember ? await rememberDevice(conn, req, res, visitorId, now()) : null;
      const recent = await findRecentVisit(conn, visitorId, settings.duplicateWindowMinutes, now());
      if (recent) return ['already', recent];
      return ['checked_in', await createVisit(conn, { visitorId, host: b.host, hostIsOther: b.hostIsOther, purpose: b.purpose,
        peopleCount: b.peopleCount, type: 'self', deviceId, device: deviceSummary(req.get('user-agent')), now: now() })];
    });
    setVisitCookie(req, res, visit);
    reply(res, status, visit);
  }));

  r.patch('/visits/:id', wrap(async (req, res) => {
    const { pool, now, config } = req.app.locals;
    const id = Number(req.params.id);
    const b = parseVisitBody(z.object(visitFields), req.body, await getSettings(pool), parse);
    const visit = await getVisit(pool, id);
    if (!visit) throw httpError(404, 'not_found', 'Visit not found');
    const d = await deviceFromCookie(pool, req);
    const [vid, mac] = String(req.cookies?.gb_visit || '').split('.');
    const owns = (d && d.visitor_id === visit.visitorId) || (Number(vid) === id && mac === visitMac(id, config.appSecret));
    if (!owns) throw httpError(403, 'not_yours', 'This visit belongs to someone else');
    if (now() > new Date(editableUntil(visit))) throw httpError(409, 'edit_window_closed', 'This visit can no longer be changed');
    await pool.query('UPDATE visits SET host = ?, purpose = ?, people_count = ? WHERE id = ?', [b.host, b.purpose, b.peopleCount, id]);
    await pool.query('UPDATE visitors SET last_host = ?, last_host_is_other = ?, last_purpose = ? WHERE id = ?', [b.host, b.hostIsOther ? 1 : 0, b.purpose, visit.visitorId]);
    res.json({ visit: await getVisit(pool, id) });
  }));

  r.post('/lookup', wrap(async (req, res) => {
    const { pool, now } = req.app.locals;
    const b = parse(z.object({ phone: z.string().max(30), name: z.string().trim().min(1).max(100), remember: z.boolean().default(true) }), req.body);
    const phone = normalizePhone(b.phone);
    const out = await tx(pool, async conn => {
      const p = await findVisitorByPhoneAndName(conn, phone, b.name);
      if (!p) return null;
      if (b.remember) await rememberDevice(conn, req, res, p.id, now());
      return { name: p.name, company: p.company, host: p.last_host, hostIsOther: Boolean(p.last_host_is_other), purpose: p.last_purpose };
    });
    res.json(out ? { found: true, prefill: out } : { found: false });
  }));

  r.post('/forget', wrap(async (req, res) => {
    const t = req.cookies?.gb_device;
    if (t) await req.app.locals.pool.query('DELETE FROM devices WHERE token_hash = ?', [sha256(t)]);
    res.clearCookie('gb_device', { path: '/' });
    res.clearCookie('gb_visit', { path: '/' });
    res.json({ ok: true });
  }));

  return r;
}
