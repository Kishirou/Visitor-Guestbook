// Indonesian phone numbers → "62…" digits, or null when not plausible.
export function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  let d = raw.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^\d{10,15}$/.test(d) ? d : null;
}
