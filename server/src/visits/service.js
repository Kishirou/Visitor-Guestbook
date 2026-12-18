import { z } from 'zod';
import { normalizePhone } from '../util/phone.js';
import { firstNameMatches } from '../util/names.js';
import { httpError } from '../errors.js';

export const VISIT_SELECT = `SELECT v.*, p.name, p.company, p.phone FROM visits v JOIN visitors p ON p.id = v.visitor_id`;

export const toVisitDto = r => ({
  id: r.id, visitorId: r.visitor_id, name: r.name, company: r.company, phone: r.phone,
  host: r.host, purpose: r.purpose, peopleCount: r.people_count, type: r.type,
  checkedInAt: r.checked_in_at.toISOString(), enteredBy: r.entered_by_name ?? null,
  invitationId: r.invitation_id ?? null, device: r.device ?? null,
});

export async function getVisit(conn, id) {
  const [rows] = await conn.query(`${VISIT_SELECT} WHERE v.id = ?`, [id]);
  return rows[0] ? toVisitDto(rows[0]) : null;
}

export async function createVisit(conn, { visitorId, host, hostIsOther = false, purpose, peopleCount = 1, type, enteredBy = null,
  invitationId = null, deviceId = null, device = null, now }) {
  const [r] = await conn.query(
    `INSERT INTO visits (visitor_id, checked_in_at, host, purpose, people_count, type, entered_by, entered_by_name, invitation_id, device_id, device)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [visitorId, now, host, purpose, peopleCount, type, enteredBy?.id ?? null, enteredBy?.name ?? null, invitationId, deviceId, device]);
  await conn.query('UPDATE visitors SET last_host = ?, last_host_is_other = ?, last_purpose = ?, last_visit_at = ? WHERE id = ?',
    [host, hostIsOther ? 1 : 0, purpose, now, visitorId]);
  return getVisit(conn, r.insertId);
}

export async function findRecentVisit(conn, visitorId, minutes, now) {
  const since = new Date(now.getTime() - minutes * 60000);
  const [rows] = await conn.query(`${VISIT_SELECT} WHERE v.visitor_id = ? AND v.checked_in_at >= ? ORDER BY v.checked_in_at DESC LIMIT 1`, [visitorId, since]);
  return rows[0] ? toVisitDto(rows[0]) : null;
}

// Reuse a visitor only when the phone matches AND the first name matches; otherwise a new person.
export async function findVisitorByPhoneAndName(conn, phone, name) {
  if (!phone) return null;
  const [rows] = await conn.query('SELECT * FROM visitors WHERE phone = ? ORDER BY last_visit_at DESC', [phone]);
  return rows.find(v => firstNameMatches(name, v.name)) || null;
}

export async function findOrCreateVisitor(conn, { name, company = '', phone = null, now }) {
  const existing = await findVisitorByPhoneAndName(conn, phone, name);
  if (existing) {
    await conn.query('UPDATE visitors SET name = ?, company = ? WHERE id = ?', [name, company, existing.id]);
    return existing.id;
  }
  const [r] = await conn.query('INSERT INTO visitors (name, company, phone, created_at) VALUES (?,?,?,?)', [name, company, phone, now]);
  return r.insertId;
}

// Parse a body that has host/hostIsOther, reporting a bad host together with any other field errors.
export function parseVisitBody(schema, body, settings, parse) {
  const b = body ?? {};
  const hostBad = typeof b.host === 'string' && b.host.trim() && !b.hostIsOther && !settings.hosts.some(h => h.name === b.host.trim());
  try {
    const out = parse(schema, b);
    if (hostBad) checkHost(settings, out.host, out.hostIsOther);
    return out;
  } catch (e) {
    if (hostBad && e.code === 'invalid') e.extra.fields.host ??= 'Pick someone from the list or choose Other';
    throw e;
  }
}

export function checkHost(settings, host, hostIsOther) {
  if (!hostIsOther && !settings.hosts.some(h => h.name === host)) {
    throw httpError(400, 'invalid', 'Please check the highlighted fields', { fields: { host: 'Pick someone from the list or choose Other' } });
  }
}

const str = (min, max) => z.string().trim().min(min).max(max);
export const phoneField = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) { ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number' }); return z.NEVER; }
  return p;
});
export const visitFields = {
  host: str(1, 100), hostIsOther: z.boolean().default(false), purpose: str(1, 50),
  peopleCount: z.coerce.number().int().min(1).max(50).default(1),
};
export const personFields = { name: str(2, 100), company: z.string().trim().max(150).default('') };
