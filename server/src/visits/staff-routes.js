import { Router } from 'express';
import { z } from 'zod';
import { getSettings } from '../settings/service.js';
import { dayRange } from '../util/time.js';
import { parse, wrap, httpError } from '../errors.js';
import { tx } from '../db.js';
import { VISIT_SELECT, toVisitDto, createVisit, findOrCreateVisitor, parseVisitBody, visitFields, personFields, phoneField } from './service.js';

export const likeEscape = s => s.replace(/[\\%_]/g, c => '\\' + c);

export function staffRoutes() {
  const r = Router();

  r.get('/visits/today', wrap(async (req, res) => {
    const { pool, now, config } = req.app.locals;
    const { start, end } = dayRange(now(), config.appTz);
    const [rows] = await pool.query(`${VISIT_SELECT} WHERE v.checked_in_at >= ? AND v.checked_in_at < ? ORDER BY v.checked_in_at DESC`, [start, end]);
    res.json({ items: rows.map(toVisitDto) });
  }));

  r.get('/visitors/search', wrap(async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ items: [] });
    const like = `%${likeEscape(q)}%`;
    const digits = q.replace(/\D/g, '');
    const phoneLike = digits.length >= 3 ? `%${digits.replace(/^0/, '')}%` : null;
    const [rows] = await req.app.locals.pool.query(
      `SELECT * FROM visitors WHERE name LIKE ? OR company LIKE ? ${phoneLike ? 'OR phone LIKE ?' : ''}
       ORDER BY last_visit_at DESC LIMIT 20`, phoneLike ? [like, like, phoneLike] : [like, like]);
    res.json({ items: rows.map(p => ({ id: p.id, name: p.name, company: p.company, phone: p.phone, lastHost: p.last_host,
      lastPurpose: p.last_purpose, lastVisitAt: p.last_visit_at ? p.last_visit_at.toISOString() : null })) });
  }));

  r.post('/visits', wrap(async (req, res) => {
    const { pool, now } = req.app.locals;
    const settings = await getSettings(pool);
    const schema = z.object({ ...personFields, ...visitFields, visitorId: z.number().int().positive().optional(),
      phone: z.union([z.literal(''), z.null(), phoneField]).optional().transform(v => v || null) });
    const b = parseVisitBody(schema, req.body, settings, parse);
    const visit = await tx(pool, async conn => {
      let visitorId = b.visitorId;
      if (visitorId) {
        const [r2] = await conn.query('UPDATE visitors SET name = ?, company = ?, phone = COALESCE(?, phone) WHERE id = ?', [b.name, b.company, b.phone, visitorId]);
        if (!r2.affectedRows) throw httpError(400, 'invalid', 'Visitor not found', { fields: { visitorId: 'Visitor not found' } });
      } else {
        visitorId = await findOrCreateVisitor(conn, { name: b.name, company: b.company, phone: b.phone, now: now() });
      }
      return createVisit(conn, { visitorId, host: b.host, hostIsOther: b.hostIsOther, purpose: b.purpose, peopleCount: b.peopleCount,
        type: 'operator', enteredBy: req.user, now: now() });
    });
    res.json({ visit });
  }));

  return r;
}
