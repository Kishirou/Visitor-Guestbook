import { wrap } from '../errors.js';
import { dayRange, weekRange, monthRange } from '../util/time.js';

export const dashboardRoute = () => wrap(async (req, res) => {
  const { pool, now, config } = req.app.locals;
  const count = async ({ start, end }) => Number((await pool.query('SELECT COUNT(*) AS c FROM visits WHERE checked_in_at >= ? AND checked_in_at < ?', [start, end]))[0][0].c);
  const t = now();
  res.json({ today: await count(dayRange(t, config.appTz)), week: await count(weekRange(t, config.appTz)), month: await count(monthRange(t, config.appTz)) });
});
