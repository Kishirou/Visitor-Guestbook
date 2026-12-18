const clean = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

export function firstNameMatches(typed, stored) {
  const a = clean(typed), b = clean(stored);
  if (!a || !b) return false;
  const fa = a.split(' ')[0], fb = b.split(' ')[0];
  if (fa.length >= 3 && fb.length >= 3) return fa === fb;
  return a === b;
}
