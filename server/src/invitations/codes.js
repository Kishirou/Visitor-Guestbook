import { randomToken, sha256, encrypt } from '../util/crypto.js';

export function newCode(secret) {
  const code = randomToken(24);
  return { code, hash: sha256(code), enc: encrypt(code, secret) };
}

// A USB scanner types the QR text then Enter: accept a bare code or any URL ending in /i/<code>.
export function parseScanned(input) {
  const s = String(input || '').trim();
  const m = s.match(/\/i\/([A-Za-z0-9_-]{20,64})\/?$/) || s.match(/^([A-Za-z0-9_-]{20,64})$/);
  return m ? m[1] : null;
}
