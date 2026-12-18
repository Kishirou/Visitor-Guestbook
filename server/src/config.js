import { fileURLToPath } from 'node:url';
export function loadConfig(env = process.env) {
  const secret = env.APP_SECRET;
  if (!secret) throw new Error('Missing APP_SECRET');
  if (secret.length < 32) throw new Error('APP_SECRET must be at least 32 characters');
  const publicUrl = (env.PUBLIC_URL || 'http://localhost:8080').replace(/\/+$/, '');
  return {
    port: Number(env.PORT || 8080),
    publicUrl,
    isHttps: publicUrl.startsWith('https://'),
    appSecret: secret,
    appTz: env.APP_TZ || 'Asia/Jakarta',
    publicDir: env.PUBLIC_DIR || fileURLToPath(new URL('../public', import.meta.url)),
    db: {
      host: env.DB_HOST || '127.0.0.1',
      port: Number(env.DB_PORT || 3306),
      user: env.DB_USER || 'guestbook',
      password: env.DB_PASSWORD || '',
      database: env.DB_NAME || 'guestbook',
      ssl: sslOption(env.DB_SSL),
    },
  };
}

// MySQL 8 logins (caching_sha2_password) need TLS. "on" (default) encrypts but accepts the
// server's self-signed certificate; "verify" also checks it; "off" disables TLS.
function sslOption(v = 'on') {
  if (v === 'off') return undefined;
  if (v === 'verify') return { rejectUnauthorized: true };
  return { rejectUnauthorized: false };
}
