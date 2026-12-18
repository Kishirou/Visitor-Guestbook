import { Router } from 'express';
import { z } from 'zod';
import { parse, wrap, httpError } from '../errors.js';
import { dateRangeOf, localDate } from '../util/time.js';
import { VISIT_SELECT, toVisitDto, getVisit, phoneField } from './service.js';
import { likeEscape } from './staff-routes.js';
import { exportVisits } from './export.js';

export async function audit(pool, userId, action, target, before, after, now) {
  await pool.query('INSERT INTO audit_log (user_id, action, target, before_json, after_json, created_at) VALUES (?,?,?,?,?,?)',
    [userId, action, target, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null, now]);
}

function whereFor(query, tz) {
  const w = [], p = [];
  const q = String(query.q || '').trim();
  if (q) { const l = `%${likeEscape(q)}%`; w.push('(p.name LIKE ? OR p.company LIKE ? OR p.phone LIKE ?)'); p.push(l, l, l); }
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (day.test(query.from || '') || day.test(query.to || '')) {
    const r = dateRangeOf(day.test(query.from || '') ? query.from : '2000-01-01', day.test(query.to || '') ? query.to : '2999-12-31', tz);
    w.push('v.checked_in_at >= ? AND v.checked_in_at < ?'); p.push(r.start, r.end);
  }
  if (['self', 'returning', 'invited', 'operator'].includes(query.type)) { w.push('v.type = ?'); p.push(query.type); }
  if (query.host) { w.push('v.host = ?'); p.push(String(query.host)); }
  return { sql: w.length ? `WHERE ${w.join(' AND ')}` : '', params: p };
}

export function adminVisitRoutes() {
  const r = Router();

  r.get('/', wrap(async (req, res) => {
    const { pool, config } = req.app.locals;
    const { sql, params } = whereFor(req.query, config.appTz);
    const page = Math.max(1, Number(req.query.page) || 1), pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize) || 50));
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM visits v JOIN visitors p ON p.id = v.visitor_id ${sql}`, params);
    const [rows] = await pool.query(`${VISIT_SELECT} ${sql} ORDER BY v.checked_in_at DESC, v.id DESC LIMIT ? OFFSET ?`, [...params, pageSize, (page - 1) * pageSize]);
    res.json({ items: rows.map(toVisitDto), total: Number(total) });
  }));

  r.get('/export.xlsx', wrap(async (req, res) => {
    const { pool, config, now } = req.app.locals;
    const { sql, params } = whereFor(req.query, config.appTz);
    const [rows] = await pool.query(`${VISIT_SELECT} ${sql} ORDER BY v.checked_in_at DESC LIMIT 100000`, params);
    res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .set('Content-Disposition', `attachment; filename="visits-${localDate(now(), config.appTz)}.xlsx"`)
      .send(await exportVisits(rows.map(toVisitDto), config.appTz));
  }));

  r.patch('/:id', wrap(async (req, res) => {
    const { pool, now } = req.app.locals;
    const before = await getVisit(pool, req.params.id);
    if (!before) throw httpError(404, 'not_found', 'Visit not found');
    const b = parse(z.object({
      name: z.string().trim().min(2).max(100), company: z.string().trim().max(150),
      phone: z.union([z.literal(''), z.null(), phoneField]).transform(v => v || null),
      host: z.string().trim().min(1).max(100), purpose: z.string().trim().min(1).max(50),
      peopleCount: z.coerce.number().int().min(1).max(50),
    }).partial(), req.body);
    const visitCols = { host: 'host', purpose: 'purpose', peopleCount: 'people_count' };
    const personCols = { name: 'name', company: 'company', phone: 'phone' };
    for (const [cols, table, id] of [[visitCols, 'visits', before.id], [personCols, 'visitors', before.visitorId]]) {
      const keys = Object.keys(cols).filter(k => k in b);
      if (keys.length) await pool.query(`UPDATE ${table} SET ${keys.map(k => `${cols[k]} = ?`).join(', ')} WHERE id = ?`, [...keys.map(k => b[k]), id]);
    }
    const after = await getVisit(pool, before.id);
    await audit(pool, req.user.id, 'edit_visit', `visit:${before.id}`, before, after, now());
    res.json({ visit: after });
  }));

  r.delete('/:id', wrap(async (req, res) => {
    const { pool, now } = req.app.locals;
    const before = await getVisit(pool, req.params.id);
    if (!before) throw httpError(404, 'not_found', 'Visit not found');
    await pool.query('DELETE FROM visits WHERE id = ?', [before.id]);
    await audit(pool, req.user.id, 'delete_visit', `visit:${before.id}`, before, null, now());
    res.json({ ok: true });
  }));

  return r;
}
