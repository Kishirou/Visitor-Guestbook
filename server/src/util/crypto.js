import crypto from 'node:crypto';

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
export const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const keyFor = secret => crypto.createHash('sha256').update(secret + ':invitations').digest();

export function encrypt(text, secret) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyFor(secret), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), body].map(b => b.toString('base64url')).join('.');
}

export function decrypt(blob, secret) {
  const [iv, tag, body] = blob.split('.').map(p => Buffer.from(p, 'base64url'));
  const d = crypto.createDecipheriv('aes-256-gcm', keyFor(secret), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString('utf8');
}
