import { getSettings } from '../settings/service.js';
import { localDate, localMidnight } from '../util/time.js';

export async function runRetention(pool, { now = new Date(), retentionDays }) {
  const out = { visits: 0, visitors: 0, devices: 0, invitations: 0 };
  if (!retentionDays) return out;
  const cutoff = new Date(now.getTime() - retentionDays * 864e5);
  const cutoffDate = cutoff.toISOString().slice(0, 10);
  out.visits = (await pool.query('DELETE FROM visits WHERE checked_in_at < ?', [cutoff]))[0].affectedRows;
  out.devices = (await pool.query('DELETE d FROM devices d LEFT JOIN visits v ON v.visitor_id = d.visitor_id WHERE v.id IS NULL'))[0].affectedRows;
  out.visitors = (await pool.query('DELETE p FROM visitors p LEFT JOIN visits v ON v.visitor_id = p.id WHERE v.id IS NULL AND p.created_at < ?', [cutoff]))[0].affectedRows;
  out.invitations = (await pool.query('DELETE i FROM invitations i LEFT JOIN visits v ON v.invitation_id = i.id WHERE v.id IS NULL AND i.valid_to < ?', [cutoffDate]))[0].affectedRows;
  await pool.query('DELETE FROM audit_log WHERE created_at < ?', [cutoff]);
  return out;
}

// Runs once at start, then daily at 02:00 in APP_TZ.
export function startRetentionSchedule(pool, config, log = console) {
  const run = async () => {
    try {
      const { retentionDays } = await getSettings(pool);
      const r = await runRetention(pool, { retentionDays });
      if (Object.values(r).some(Boolean)) log.log('Retention cleanup:', r);
    } catch (e) { log.error('Retention cleanup failed:', e.message); }
  };
  const scheduleNext = () => {
    const now = new Date();
    const [y, m, d] = localDate(now, config.appTz).split('-').map(Number);
    let next = new Date(localMidnight(y, m, d, config.appTz).getTime() + 2 * 3600e3);
    if (next <= now) next = new Date(localMidnight(y, m, d + 1, config.appTz).getTime() + 2 * 3600e3);
    setTimeout(async () => { await run(); scheduleNext(); }, next - now).unref();
  };
  run();
  scheduleNext();
}
