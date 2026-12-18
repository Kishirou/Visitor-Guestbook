import { localDate } from '../util/time.js';
import { decrypt } from '../util/crypto.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fmt = (ymd, withYear = true) => { const [y, m, d] = ymd.split('-').map(Number); return `${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`; };

export function dateText(from, to) {
  if (from === to) return fmt(from);
  const [y1, m1] = from.split('-'), [y2, m2] = to.split('-');
  if (y1 === y2 && m1 === m2) return `${Number(from.slice(8))}–${fmt(to)}`;
  if (y1 === y2) return `${fmt(from, false)} – ${fmt(to)}`;
  return `${fmt(from)} – ${fmt(to)}`;
}

const ymd = d => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d));

export const INVITATION_SELECT = `SELECT i.*, (SELECT COUNT(*) FROM visits v WHERE v.invitation_id = i.id) AS visit_count FROM invitations i`;

export function invitationStatus(row, today) {
  if (row.status === 'cancelled') return 'cancelled';
  if (today > ymd(row.valid_to)) return 'expired';
  if (Number(row.visit_count) > 0) return 'used';
  return 'waiting';
}

export const toInvitationDto = (r, today) => ({
  id: r.id, name: r.name, company: r.company, email: r.email, phone: r.phone, host: r.host, purpose: r.purpose,
  validFrom: ymd(r.valid_from), validTo: ymd(r.valid_to), status: invitationStatus(r, today),
  emailSentAt: r.email_sent_at ? r.email_sent_at.toISOString() : null, createdAt: r.created_at.toISOString(),
});

export const todayIn = (locals) => localDate(locals.now(), locals.config.appTz);
export const codeOfRow = (row, config) => decrypt(row.code_enc, config.appSecret);
export const inviteUrl = (code, config) => `${config.publicUrl}/i/${code}`;

export function cardInputFor(row, settings, config) {
  return {
    siteName: settings.siteName, guestName: row.name, company: row.company,
    dateText: dateText(ymd(row.valid_from), ymd(row.valid_to)), host: row.host, purpose: row.purpose,
    qrText: inviteUrl(codeOfRow(row, config), config),
  };
}
