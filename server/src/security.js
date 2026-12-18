import { httpError } from './errors.js';

// Staff changes must carry a header a cross-site form cannot send.
export function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'guestbook') return next(httpError(403, 'csrf', 'Missing request header'));
  next();
}

import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';

const limiter = limit => rateLimit({ windowMs: 10 * 60 * 1000, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'rate_limited', message: 'Too many tries. Please wait a few minutes.' }) });

export function applySecurity(app, config) {
  app.set('trust proxy', 1); // behind Nginx Proxy Manager / one reverse proxy
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: true, directives: {
      'default-src': ["'self'"], 'img-src': ["'self'", 'data:', 'blob:', 'https:', 'http:'], 'style-src': ["'self'", "'unsafe-inline'"],
      'script-src': ["'self'"], 'connect-src': ["'self'"], 'font-src': ["'self'", 'data:'],
      'upgrade-insecure-requests': config.isHttps ? [] : null } },
    strictTransportSecurity: config.isHttps,
  }));
  app.use('/api/public/checkin', limiter(20));
  app.use('/api/public/lookup', limiter(10));
  app.use('/api/auth/login', limiter(20));
}
