import { Router } from 'express';
import { z } from 'zod';
import { parse, wrap, httpError } from '../errors.js';
import { getSettings, saveSettings } from '../settings/service.js';
import { audit } from '../visits/admin-routes.js';

const text = (min, max) => z.string().trim().min(min).max(max);
const schema = z.object({
  siteName: text(1, 100),
  retentionDays: z.number().int().min(0).max(3650),
  duplicateWindowMinutes: z.number().int().min(0).max(240),
  operatorsCanInvite: z.boolean(),
  hosts: z.array(z.object({ name: text(1, 100), department: z.string().trim().max(100).default('') })).max(500),
  purposes: z.array(text(1, 50)).min(1).max(50),
  smtp: z.object({ host: z.string().trim().max(200), port: z.number().int().min(1).max(65535), secure: z.boolean(),
    user: z.string().trim().max(200), from: z.string().trim().max(254), password: z.string().max(500).optional() }),
}).partial();

export function settingsRoutes() {
  const r = Router();
  r.get('/', wrap(async (req, res) => res.json(await getSettings(req.app.locals.pool))));
  r.put('/', wrap(async (req, res) => {
    const { pool, config, now } = req.app.locals;
    const b = parse(schema, req.body);
    const before = await getSettings(pool);
    const after = await saveSettings(pool, config, b);
    await audit(pool, req.user.id, 'change_setting', 'settings', before, after, now());
    res.json(after);
  }));
  r.post('/test-email', wrap(async (req, res) => {
    const { to } = parse(z.object({ to: z.string().trim().email('Enter a valid email') }), req.body);
    try {
      await req.app.locals.mailer.send({ to, subject: 'Test email — Visitor Guestbook', text: 'Email works. / Email berfungsi.' });
    } catch (e) {
      throw httpError(502, 'email_failed', e.message);
    }
    res.json({ ok: true });
  }));
  return r;
}
