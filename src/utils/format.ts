import type { Lang } from '../api/types';

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

interface JakartaParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: string;
  minute: string;
}

function getJakartaParts(isoUtc: string): JakartaParts | null {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return null;

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }

  let hour = map.hour ?? '00';
  if (hour === '24') hour = '00';

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: hour.padStart(2, '0'),
    minute: (map.minute ?? '00').padStart(2, '0'),
  };
}

export function formatWibDateTime(isoUtc: string | null | undefined, lang: Lang): string {
  if (!isoUtc) return '—';
  const p = getJakartaParts(isoUtc);
  if (!p) return '—';
  const months = lang === 'id' ? MONTHS_ID : MONTHS_EN;
  const monthLabel = months[p.month - 1] ?? '';
  return `${p.day} ${monthLabel} ${p.year}, ${p.hour}:${p.minute}`;
}

export function formatWibTime(isoUtc: string | null | undefined): string {
  if (!isoUtc) return '—';
  const p = getJakartaParts(isoUtc);
  if (!p) return '—';
  return `${p.hour}:${p.minute}`;
}

export function formatYmdDate(ymd: string, lang: Lang): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return ymd;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const months = lang === 'id' ? MONTHS_ID : MONTHS_EN;
  const monthLabel = months[month - 1] ?? '';
  return `${day} ${monthLabel} ${year}`;
}

export function formatDateRange(validFrom: string, validTo: string, lang: Lang): string {
  if (!validFrom && !validTo) return '—';
  if (!validTo || validFrom === validTo) {
    return formatYmdDate(validFrom, lang);
  }
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(validFrom);
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(validTo);
  if (m1 && m2 && m1[1] === m2[1]) {
    const months = lang === 'id' ? MONTHS_ID : MONTHS_EN;
    const d1 = Number(m1[3]);
    const mo1 = months[Number(m1[2]) - 1] ?? '';
    const d2 = Number(m2[3]);
    const mo2 = months[Number(m2[2]) - 1] ?? '';
    return `${d1} ${mo1} – ${d2} ${mo2} ${m1[1]}`;
  }
  return `${formatYmdDate(validFrom, lang)} – ${formatYmdDate(validTo, lang)}`;
}

export function todayYmdJakarta(now: Date = new Date()): string {
  const p = getJakartaParts(now.toISOString());
  if (!p) return '2026-12-18';
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  if (digits.startsWith('8')) {
    return '62' + digits;
  }
  return digits;
}

export function extractInvitationCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const segments = url.pathname.split('/').filter(Boolean);
      const iIndex = segments.indexOf('i');
      if (iIndex !== -1 && segments[iIndex + 1]) {
        return decodeURIComponent(segments[iIndex + 1]);
      }
      if (segments.length > 0) {
        return decodeURIComponent(segments[segments.length - 1]);
      }
    }
  } catch {
    // Fallback to string parsing
  }
  const match = /\/i\/([^/?#]+)/i.exec(trimmed);
  if (match?.[1]) {
    return decodeURIComponent(match[1]);
  }
  return trimmed;
}

export function isWithinEditWindow(editableUntilIso: string | null | undefined, nowMs: number = Date.now()): boolean {
  if (!editableUntilIso) return false;
  const target = new Date(editableUntilIso).getTime();
  if (Number.isNaN(target)) return false;
  return nowMs < target;
}

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Jumat, 18 Des 2026" / "Friday, 18 Dec 2026", in Asia/Jakarta. */
export function formatWibLongDate(isoUtc: string, lang: Lang): string {
  const p = getJakartaParts(isoUtc);
  if (!p) return '—';
  const weekday = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  const days = lang === 'id' ? DAYS_ID : DAYS_EN;
  const months = lang === 'id' ? MONTHS_ID : MONTHS_EN;
  return `${days[weekday]}, ${p.day} ${months[p.month - 1]} ${p.year}`;
}

/** "6281234567890" → "0812-3456-7890" for display. Other numbers are shown as stored. */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '—';
  const local = phone.startsWith('62') ? `0${phone.slice(2)}` : phone;
  if (!/^0\d{8,13}$/.test(local)) return phone;
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3');
}
