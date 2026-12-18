import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import { requireCsrf, applySecurity } from './security.js';
import { authRoutes } from './auth/routes.js';
import { publicRoutes } from './visits/public-routes.js';
import { staffRoutes } from './visits/staff-routes.js';
import { createMailer, invitationEmail } from './mail/mailer.js';
import { settingsRoutes } from './admin/settings-routes.js';
import { adminVisitRoutes } from './visits/admin-routes.js';
import { dashboardRoute } from './admin/dashboard-routes.js';
import { userRoutes } from './admin/users-routes.js';
import { posterPdf } from './cards/card.js';
import { wrap } from './errors.js';
import { getSettings } from './settings/service.js';
import { httpError } from './errors.js';
import { getInvitation, adminInvitationRoutes, publicInvitationRoutes, scanRoute } from './invitations/routes.js';
import { requireUser, requireRole } from './auth/middleware.js';
import { serveLogo, logoAdminRoutes } from './settings/logo.js';

export function buildApp({ config, pool, mailer = null, now = () => new Date() }) {
  const app = express();
  mailer ||= createMailer({ pool, config });
  // Sends (or re-sends) an invitation email; on failure the invitation stays and the request answers 502.
  const sendInvitation = async (req, id) => {
    const row = await getInvitation(pool, id);
    try {
      await mailer.send(await invitationEmail(row, await getSettings(pool), config));
    } catch (e) {
      throw httpError(502, 'email_failed', `Invitation saved, but the email could not be sent: ${e.message}`);
    }
    await pool.query('UPDATE invitations SET email_sent_at = ? WHERE id = ?', [now(), id]);
  };
  Object.assign(app.locals, { config, pool, mailer, now });
  app.disable('x-powered-by');
  applySecurity(app, config);
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.get('/api/public/logo', wrap(serveLogo));
  app.use('/api/public/invitations', publicInvitationRoutes());
  app.use('/api/public', publicRoutes());
  app.use('/api/auth', requireCsrf, authRoutes());
  app.use('/api/staff', requireCsrf, requireUser, staffRoutes());
  app.post('/api/staff/scan', scanRoute());
  app.use('/api/admin', requireCsrf, requireUser);
  app.use('/api/admin/invitations', adminInvitationRoutes({ sendInvitation }));
  app.use('/api/admin', requireRole('admin'));
  app.get('/api/admin/ping', (req, res) => res.json({ ok: true }));
  app.use('/api/admin/settings/logo', logoAdminRoutes());
  app.use('/api/admin/settings', settingsRoutes());
  app.use('/api/admin/visits', adminVisitRoutes());
  app.get('/api/admin/dashboard', dashboardRoute());
  app.use('/api/admin/users', userRoutes());
  app.get('/api/admin/poster.pdf', wrap(async (req, res) => {
    const s = await getSettings(pool);
    res.type('application/pdf').set('Content-Disposition', 'inline; filename="poster.pdf"').send(await posterPdf({ siteName: s.siteName, checkinUrl: `${config.publicUrl}/` }));
  }));

  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found', message: 'Not found' }));

  // The built React app (web/ → server/public). Any other GET returns index.html so app routes work on reload.
  if (config.publicDir && fs.existsSync(path.join(config.publicDir, 'index.html'))) {
    app.use(express.static(config.publicDir, { index: false, maxAge: '1h' }));
    app.get(/.*/, (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(config.publicDir, 'index.html')));
  }
  app.use((err, req, res, next) => {
    if (err.status && err.code) return res.status(err.status).json({ error: err.code, message: err.message, ...(err.extra || {}) });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'too_large', message: 'The file is too large (1 MB at most).' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid', message: 'Invalid JSON' });
    console.error(err);
    res.status(500).json({ error: 'server_error', message: 'Something went wrong' });
  });
  return app;
}
