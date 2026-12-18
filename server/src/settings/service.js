import { encrypt, decrypt } from '../util/crypto.js';

export const DEFAULTS = {
  siteName: 'Visitor Guestbook',
  logoUrl: null,
  retentionDays: 90,
  duplicateWindowMinutes: 10,
  operatorsCanInvite: false,
  hosts: [],
  purposes: ['Meeting', 'Delivery', 'Interview', 'Contractor', 'Other'],
  smtp: { host: '', port: 587, secure: false, user: '', from: '' },
};
// logoUrl is derived from the uploaded logo, never stored as a setting.
const KEYS = Object.keys(DEFAULTS).filter(k => k !== 'logoUrl');

async function readAll(pool) {
  const [rows] = await pool.query('SELECT k, v FROM settings');
  const o = {};
  for (const r of rows) o[r.k] = r.v;
  return o;
}

export async function getSettings(pool) {
  const stored = await readAll(pool);
  const s = {};
  for (const k of KEYS) s[k] = k in stored ? stored[k] : structuredClone(DEFAULTS[k]);
  s.smtp = { ...DEFAULTS.smtp, ...s.smtp, passwordSet: Boolean(stored.smtpPassword) };
  const [logo] = await pool.query('SELECT UNIX_TIMESTAMP(updated_at) * 1000 AS v FROM site_logo WHERE id = 1');
  s.logoUrl = logo[0] ? `/api/public/logo?v=${Math.round(Number(logo[0].v))}` : null;
  return s;
}

export async function getSmtpSecret(pool, config) {
  const stored = await readAll(pool);
  return stored.smtpPassword ? { password: decrypt(stored.smtpPassword, config.appSecret) } : null;
}

const put = (pool, k, v) => pool.query('INSERT INTO settings (k, v) VALUES (?, CAST(? AS JSON)) ON DUPLICATE KEY UPDATE v = VALUES(v)', [k, JSON.stringify(v)]);

export async function saveSettings(pool, config, partial) {
  for (const k of KEYS) {
    if (!(k in partial)) continue;
    if (k === 'smtp') {
      const { password, passwordSet, ...rest } = partial.smtp;
      await put(pool, 'smtp', rest);
      if (password) await put(pool, 'smtpPassword', encrypt(password, config.appSecret));
    } else {
      await put(pool, k, partial[k]);
    }
  }
  return getSettings(pool);
}
