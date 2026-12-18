import {
  extractInvitationCode,
  formatDateRange,
  normalizePhone,
  todayYmdJakarta,
} from '../utils/format';
import {
  AdminUpdateVisitBody,
  ApiError,
  AutoCheckinResponse,
  CheckinBody,
  CheckinResponse,
  CreateInvitationBody,
  CreateUserBody,
  DashboardStats,
  Host,
  Invitation,
  InvitationStatus,
  InvitationsFilter,
  LookupBody,
  LookupResponse,
  PublicInvitationInfo,
  ScanResponse,
  Settings,
  SiteInfo,
  UpdateMyVisitBody,
  UpdateSettingsBody,
  UpdateUserBody,
  User,
  Visit,
  VisitType,
  VisitorSummary,
  VisitsFilter,
  WalkinBody,
} from './types';

interface MockUserRecord extends User {
  password: string;
}

interface MockInvitationRecord extends Invitation {
  code: string;
}

interface MockState {
  settings: Settings;
  users: MockUserRecord[];
  visitors: VisitorSummary[];
  visits: Visit[];
  invitations: MockInvitationRecord[];
  rememberedVisitorId: number | null;
  loggedInUserId: number | null;
  failedLogins: Record<string, { count: number; lockedUntil: string | null }>;
  nextVisitId: number;
  nextVisitorId: number;
  nextInvitationId: number;
  nextUserId: number;
}

function isoHoursAgo(daysAgo: number, wibHour: number, wibMinute: number): string {
  const now = new Date();
  const todayStr = todayYmdJakarta(now);
  const [y, m, d] = todayStr.split('-').map(Number);
  // Construct UTC equivalent of Asia/Jakarta (UTC+7)
  const utcMs =
    Date.UTC(y, m - 1, d - daysAgo, wibHour - 7, wibMinute, 0, 0);
  return new Date(utcMs).toISOString();
}

function ymdOffset(offsetDays: number): string {
  const todayStr = todayYmdJakarta();
  const [y, m, d] = todayStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function createInitialState(): MockState {
  const hosts: Host[] = [
    { name: 'Hendra Wijaya', department: 'Operasional Pabrik' },
    { name: 'Ratna Kusuma', department: 'Operasional Pabrik' },
    { name: 'Bagus Santoso', department: 'Pengadaan & Logistik' },
    { name: 'Dewi Lestari', department: 'Pengadaan & Logistik' },
    { name: 'Irwan Prakoso', department: 'Manajemen & Umum' },
  ];

  const purposes = ['Meeting', 'Delivery', 'Interview', 'Contractor', 'Other'];

  const settings: Settings = {
    siteName: 'PT Baja Nusantara Steel',
    logoUrl: null,
    retentionDays: 90,
    duplicateWindowMinutes: 10,
    operatorsCanInvite: false,
    hosts,
    purposes,
    smtp: {
      host: 'smtp.bajanusantara.co.id',
      port: 587,
      secure: false,
      user: 'resepsionis@bajanusantara.co.id',
      from: 'Resepsionis PT Baja Nusantara <resepsionis@bajanusantara.co.id>',
      passwordSet: true,
    },
  };

  const users: MockUserRecord[] = [
    {
      id: 1,
      name: 'Irwan Prakoso',
      username: 'admin',
      role: 'admin',
      active: true,
      password: 'admin123',
    },
    {
      id: 2,
      name: 'Rina Marlina',
      username: 'operator',
      role: 'operator',
      active: true,
      password: 'operator123',
    },
    {
      id: 3,
      name: 'Siti Nurhaliza',
      username: 'siti',
      role: 'operator',
      active: false,
      password: 'siti1234',
    },
  ];

  const visitors: VisitorSummary[] = [
    {
      id: 1,
      name: 'Budi Santoso',
      company: 'PT Krakatau Engineering',
      phone: '6281234567890',
      lastHost: 'Hendra Wijaya',
      lastPurpose: 'Meeting',
      lastVisitAt: isoHoursAgo(0, 8, 35),
    },
    {
      id: 2,
      name: 'Sari Wulandari',
      company: 'PT Gunawan Dianjaya Steel',
      phone: '6281398765432',
      lastHost: 'Bagus Santoso',
      lastPurpose: 'Delivery',
      lastVisitAt: isoHoursAgo(0, 9, 15),
    },
    {
      id: 3,
      name: 'Agus Setiawan',
      company: 'CV Mandiri Teknik',
      phone: '6285611223344',
      lastHost: 'Ratna Kusuma',
      lastPurpose: 'Contractor',
      lastVisitAt: isoHoursAgo(1, 10, 20),
    },
    {
      id: 4,
      name: 'Maya Puspita',
      company: 'PT Schneider Electric Indonesia',
      phone: '6281188990011',
      lastHost: 'Irwan Prakoso',
      lastPurpose: 'Meeting',
      lastVisitAt: isoHoursAgo(1, 14, 5),
    },
    {
      id: 5,
      name: 'Dedi Kurniawan',
      company: 'PT Ekspedisi Laut Jawa',
      phone: '6287844556677',
      lastHost: 'Dewi Lestari',
      lastPurpose: 'Delivery',
      lastVisitAt: isoHoursAgo(2, 11, 10),
    },
    {
      id: 6,
      name: 'Rizky Ramadhan',
      company: 'Institut Teknologi Bandung',
      phone: '6282133445566',
      lastHost: 'Irwan Prakoso',
      lastPurpose: 'Interview',
      lastVisitAt: isoHoursAgo(3, 9, 45),
    },
    {
      id: 7,
      name: 'Fajar Nugroho',
      company: 'PT Surya Logam Sejahtera',
      phone: '6281977665544',
      lastHost: 'Bagus Santoso',
      lastPurpose: 'Meeting',
      lastVisitAt: isoHoursAgo(4, 15, 30),
    },
    {
      id: 8,
      name: 'Nadia Kartika',
      company: 'PT Sucofindo (Persero)',
      phone: '6281299887766',
      lastHost: 'Ratna Kusuma',
      lastPurpose: 'Contractor',
      lastVisitAt: isoHoursAgo(5, 13, 0),
    },
  ];

  const sampleExtras = [
    { name: 'Andi Wijaya', company: 'PT Bakrie Pipe Industries', phone: '6281211223344' },
    { name: 'Lestari Putri', company: 'PT Bank Mandiri Tbk', phone: '6281322334455' },
    { name: 'Taufik Hidayat', company: 'CV Karya Logam', phone: '6285733445566' },
    { name: 'Wulan Dari', company: 'PT Pelindo II', phone: '6281144556677' },
    { name: 'Reza Pahlevi', company: 'PT United Tractors Tbk', phone: '6281855667788' },
    { name: 'Yuni Astuti', company: 'PT Astra International', phone: '6281766778899' },
    { name: 'Gilang Pratama', company: 'PT Semen Indonesia', phone: '6282277889900' },
    { name: 'Hana Permata', company: 'Kementerian Perindustrian', phone: '6281588990011' },
  ];

  const visits: Visit[] = [];
  let idCounter = 1;
  const types: VisitType[] = ['self', 'returning', 'invited', 'operator'];
  const devices = ['Android · Chrome', 'iOS · Safari', 'Android · Samsung Internet', null];

  // Build 40 visits over the last 10 days (4 today, 36 across days 1..9)
  const slots: Array<{ day: number; hour: number; min: number; type: VisitType }> = [
    { day: 0, hour: 8, min: 12, type: 'returning' },
    { day: 0, hour: 8, min: 47, type: 'self' },
    { day: 0, hour: 9, min: 15, type: 'invited' },
    { day: 0, hour: 10, min: 5, type: 'operator' },
  ];

  for (let d = 1; d <= 9; d++) {
    for (let k = 0; k < 4; k++) {
      slots.push({
        day: d,
        hour: 8 + k * 2,
        min: (d * 11 + k * 13) % 55,
        type: types[(d + k) % types.length],
      });
    }
  }

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const useKnown = i % 2 === 0;
    const v = useKnown
      ? visitors[i % visitors.length]
      : null;
    const extra = !useKnown ? sampleExtras[i % sampleExtras.length] : null;
    const hostObj = hosts[i % hosts.length];
    const purpose = purposes[i % 4];
    const type = slot.type;

    visits.push({
      id: idCounter,
      visitorId: v ? v.id : 100 + i,
      name: v ? v.name : extra!.name,
      company: v ? v.company : extra!.company,
      phone: v ? v.phone : extra!.phone,
      host: hostObj.name,
      purpose,
      peopleCount: i % 5 === 0 ? 2 : 1,
      type,
      checkedInAt: isoHoursAgo(slot.day, slot.hour, slot.min),
      enteredBy: type === 'operator' || type === 'invited' ? 'Rina Marlina' : null,
      invitationId: type === 'invited' ? ((i % 6) + 1) : null,
      device: type === 'self' || type === 'returning' ? devices[i % 3] : null,
    });
    idCounter++;
  }

  // Sort newest first
  visits.sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));

  const today = ymdOffset(0);
  const invitations: MockInvitationRecord[] = [
    {
      id: 1,
      code: 'INV-WAIT-01',
      name: 'Dr. Bambang Sutrisno',
      company: 'PT Krakatau Posco',
      email: 'bambang@krakatauposco.co.id',
      phone: '6281122334455',
      host: 'Hendra Wijaya',
      purpose: 'Meeting',
      validFrom: today,
      validTo: ymdOffset(1),
      status: 'waiting',
      emailSentAt: isoHoursAgo(1, 14, 0),
      createdAt: isoHoursAgo(1, 13, 55),
    },
    {
      id: 2,
      code: 'INV-WAIT-02',
      name: 'Clarissa Tanoto',
      company: 'PT Siemens Indonesia',
      email: 'clarissa.tanoto@siemens.com',
      phone: '6281233445566',
      host: 'Irwan Prakoso',
      purpose: 'Meeting',
      validFrom: ymdOffset(2),
      validTo: ymdOffset(3),
      status: 'waiting',
      emailSentAt: isoHoursAgo(1, 16, 10),
      createdAt: isoHoursAgo(1, 16, 5),
    },
    {
      id: 3,
      code: 'INV-WAIT-03',
      name: 'Heri Wibowo',
      company: 'PT Sucofindo (Persero)',
      email: 'heri.wibowo@sucofindo.co.id',
      phone: '6281355667788',
      host: 'Ratna Kusuma',
      purpose: 'Contractor',
      validFrom: today,
      validTo: today,
      status: 'waiting',
      emailSentAt: null,
      createdAt: isoHoursAgo(0, 7, 30),
    },
    {
      id: 4,
      code: 'INV-USED-01',
      name: 'Sari Wulandari',
      company: 'PT Gunawan Dianjaya Steel',
      email: 'sari@gdsteel.co.id',
      phone: '6281398765432',
      host: 'Bagus Santoso',
      purpose: 'Delivery',
      validFrom: today,
      validTo: today,
      status: 'used',
      emailSentAt: isoHoursAgo(1, 10, 0),
      createdAt: isoHoursAgo(1, 9, 58),
    },
    {
      id: 5,
      code: 'INV-EXP-01',
      name: 'Johan Prasetyo',
      company: 'CV Baja Utama',
      email: 'johan@bajautama.co.id',
      phone: '6281799887766',
      host: 'Dewi Lestari',
      purpose: 'Meeting',
      validFrom: ymdOffset(-5),
      validTo: ymdOffset(-3),
      status: 'expired',
      emailSentAt: isoHoursAgo(6, 11, 0),
      createdAt: isoHoursAgo(6, 10, 50),
    },
    {
      id: 6,
      code: 'INV-CANC-01',
      name: 'Rendra Mahendra',
      company: 'PT Mitra Teknik Nusantara',
      email: 'rendra@mitrateknik.id',
      phone: null,
      host: 'Hendra Wijaya',
      purpose: 'Contractor',
      validFrom: today,
      validTo: ymdOffset(2),
      status: 'cancelled',
      emailSentAt: isoHoursAgo(2, 15, 20),
      createdAt: isoHoursAgo(2, 15, 15),
    },
  ];

  return {
    settings,
    users,
    visitors,
    visits,
    invitations,
    rememberedVisitorId: readCookieFlag('gb_mock_device'),
    loggedInUserId: readCookieFlag('gb_mock_session'),
    failedLogins: {},
    nextVisitId: idCounter,
    nextVisitorId: 200,
    nextInvitationId: 7,
    nextUserId: 4,
  };
}

function readCookieFlag(key: string): number | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const val = window.sessionStorage.getItem(key);
    if (!val) return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function writeCookieFlag(key: string, value: number | null): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, String(value));
    }
  } catch {
    // Ignore storage errors
  }
}

let state: MockState = createInitialState();

export function resetMockState(): void {
  writeCookieFlag('gb_mock_device', null);
  writeCookieFlag('gb_mock_session', null);
  state = createInitialState();
}

function getActiveLoggedInUser(): MockUserRecord {
  if (state.loggedInUserId === null) {
    throw new ApiError({
      status: 401,
      error: 'not_logged_in',
      message: 'Authentication required',
    });
  }
  const user = state.users.find((u) => u.id === state.loggedInUserId && u.active);
  if (!user) {
    state.loggedInUserId = null;
    writeCookieFlag('gb_mock_session', null);
    throw new ApiError({
      status: 401,
      error: 'not_logged_in',
      message: 'Session expired',
    });
  }
  return user;
}

function requireAdmin(): MockUserRecord {
  const user = getActiveLoggedInUser();
  if (user.role !== 'admin') {
    throw new ApiError({
      status: 403,
      error: 'forbidden',
      message: 'Admin role required',
    });
  }
  return user;
}

function requireInvitationAccess(): MockUserRecord {
  const user = getActiveLoggedInUser();
  if (user.role !== 'admin' && !state.settings.operatorsCanInvite) {
    throw new ApiError({
      status: 403,
      error: 'forbidden',
      message: 'Not permitted to manage invitations',
    });
  }
  return user;
}

function stripPassword(u: MockUserRecord): User {
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    role: u.role,
    active: u.active,
  };
}

function findTodaysVisitForVisitor(visitorId: number): Visit | undefined {
  const today = todayYmdJakarta();
  return state.visits.find((v) => {
    if (v.visitorId !== visitorId) return false;
    const visitYmd = todayYmdJakarta(new Date(v.checkedInAt));
    return visitYmd === today;
  });
}

function buildEditableUntil(isoUtc: string): string {
  const ms = new Date(isoUtc).getTime() + 15 * 60 * 1000;
  return new Date(ms).toISOString();
}

// Public endpoints
export async function getSite(): Promise<SiteInfo> {
  return {
    siteName: state.settings.siteName,
    logoUrl: state.settings.logoUrl,
    hosts: [...state.settings.hosts],
    purposes: [...state.settings.purposes],
  };
}

export async function autoCheckin(): Promise<AutoCheckinResponse> {
  if (state.rememberedVisitorId === null) {
    return { status: 'unknown' };
  }
  const visitor = state.visitors.find((v) => v.id === state.rememberedVisitorId);
  if (!visitor) {
    state.rememberedVisitorId = null;
    writeCookieFlag('gb_mock_device', null);
    return { status: 'unknown' };
  }

  const existing = findTodaysVisitForVisitor(visitor.id);
  if (existing) {
    return {
      status: 'already',
      visit: { ...existing },
      editableUntil: buildEditableUntil(existing.checkedInAt),
    };
  }

  const nowIso = new Date().toISOString();
  const visit: Visit = {
    id: state.nextVisitId++,
    visitorId: visitor.id,
    name: visitor.name,
    company: visitor.company,
    phone: visitor.phone,
    host: visitor.lastHost ?? state.settings.hosts[0]?.name ?? 'Resepsionis',
    purpose: visitor.lastPurpose ?? state.settings.purposes[0] ?? 'Meeting',
    peopleCount: 1,
    type: 'returning',
    checkedInAt: nowIso,
    enteredBy: null,
    invitationId: null,
    device: 'Android · Chrome',
  };
  state.visits.unshift(visit);
  visitor.lastVisitAt = nowIso;

  return {
    status: 'checked_in',
    visit: { ...visit },
    editableUntil: buildEditableUntil(visit.checkedInAt),
  };
}

export async function checkin(body: CheckinBody): Promise<CheckinResponse> {
  const fields: Record<string, string> = {};
  if (!body.name.trim()) fields.name = 'Required';
  if (!body.company.trim()) fields.company = 'Required';
  const normPhone = normalizePhone(body.phone);
  if (!normPhone || normPhone.length < 8) fields.phone = 'Invalid phone number';
  if (!body.host.trim()) fields.host = 'Required';
  if (!body.purpose.trim()) fields.purpose = 'Required';
  if (!Number.isFinite(body.peopleCount) || body.peopleCount < 1) {
    fields.peopleCount = 'Must be at least 1';
  }

  if (Object.keys(fields).length > 0) {
    throw new ApiError({
      status: 400,
      error: 'invalid',
      message: 'Please check the highlighted fields',
      fields,
    });
  }

  let visitor = state.visitors.find((v) => v.phone === normPhone);
  const isReturning = Boolean(visitor);
  if (!visitor) {
    visitor = {
      id: state.nextVisitorId++,
      name: body.name.trim(),
      company: body.company.trim(),
      phone: normPhone,
      lastHost: body.host.trim(),
      lastPurpose: body.purpose.trim(),
      lastVisitAt: null,
    };
    state.visitors.push(visitor);
  } else {
    visitor.name = body.name.trim();
    visitor.company = body.company.trim();
    visitor.lastHost = body.host.trim();
    visitor.lastPurpose = body.purpose.trim();
  }

  if (body.remember) {
    state.rememberedVisitorId = visitor.id;
    writeCookieFlag('gb_mock_device', visitor.id);
  } else {
    state.rememberedVisitorId = null;
    writeCookieFlag('gb_mock_device', null);
  }

  // Duplicate check within duplicateWindowMinutes
  const windowMs = state.settings.duplicateWindowMinutes * 60 * 1000;
  const nowMs = Date.now();
  const recent = state.visits.find(
    (v) =>
      v.visitorId === visitor!.id &&
      nowMs - new Date(v.checkedInAt).getTime() <= windowMs
  );
  if (recent) {
    return {
      status: 'already',
      visit: { ...recent },
      editableUntil: buildEditableUntil(recent.checkedInAt),
    };
  }

  const nowIso = new Date().toISOString();
  const visit: Visit = {
    id: state.nextVisitId++,
    visitorId: visitor.id,
    name: visitor.name,
    company: visitor.company,
    phone: visitor.phone,
    host: body.host.trim(),
    purpose: body.purpose.trim(),
    peopleCount: Math.max(1, Math.floor(body.peopleCount)),
    type: isReturning ? 'returning' : 'self',
    checkedInAt: nowIso,
    enteredBy: null,
    invitationId: null,
    device: 'Android · Chrome',
  };
  state.visits.unshift(visit);
  visitor.lastVisitAt = nowIso;

  return {
    status: 'checked_in',
    visit: { ...visit },
    editableUntil: buildEditableUntil(visit.checkedInAt),
  };
}

export async function updateMyVisit(
  id: number,
  body: UpdateMyVisitBody
): Promise<{ visit: Visit }> {
  const visit = state.visits.find((v) => v.id === id);
  if (!visit) {
    throw new ApiError({
      status: 403,
      error: 'not_yours',
      message: 'Visit does not belong to this device',
    });
  }
  if (
    state.rememberedVisitorId !== null &&
    visit.visitorId !== state.rememberedVisitorId
  ) {
    throw new ApiError({
      status: 403,
      error: 'not_yours',
      message: 'Visit does not belong to this device',
    });
  }

  const editableUntilMs = new Date(buildEditableUntil(visit.checkedInAt)).getTime();
  if (Date.now() > editableUntilMs) {
    throw new ApiError({
      status: 409,
      error: 'edit_window_closed',
      message: 'Edit window (15 minutes) has closed',
    });
  }

  visit.host = body.host.trim() || visit.host;
  visit.purpose = body.purpose.trim() || visit.purpose;
  visit.peopleCount = Math.max(1, Math.floor(body.peopleCount));

  const visitor = state.visitors.find((v) => v.id === visit.visitorId);
  if (visitor) {
    visitor.lastHost = visit.host;
    visitor.lastPurpose = visit.purpose;
  }

  return { visit: { ...visit } };
}

export async function lookupVisitor(body: LookupBody): Promise<LookupResponse> {
  const normPhone = normalizePhone(body.phone);
  const nameQuery = body.name.trim().toLowerCase();
  if (!normPhone || !nameQuery) {
    return { found: false };
  }

  const visitor = state.visitors.find(
    (v) =>
      v.phone === normPhone &&
      v.name.toLowerCase().includes(nameQuery)
  );
  if (!visitor) {
    return { found: false };
  }

  if (body.remember) {
    state.rememberedVisitorId = visitor.id;
    writeCookieFlag('gb_mock_device', visitor.id);
  }

  const lastHost = visitor.lastHost ?? '';
  const isKnownHost = state.settings.hosts.some((h) => h.name === lastHost);

  return {
    found: true,
    prefill: {
      name: visitor.name,
      company: visitor.company,
      host: lastHost,
      hostIsOther: Boolean(lastHost) && !isKnownHost,
      purpose: visitor.lastPurpose ?? state.settings.purposes[0] ?? 'Meeting',
    },
  };
}

export async function forget(): Promise<{ ok: true }> {
  state.rememberedVisitorId = null;
  writeCookieFlag('gb_mock_device', null);
  return { ok: true };
}

export async function getPublicInvitation(
  rawCode: string
): Promise<PublicInvitationInfo> {
  const code = extractInvitationCode(rawCode).toUpperCase();
  const inv = state.invitations.find(
    (i) => i.code.toUpperCase() === code || String(i.id) === code
  );
  if (!inv) {
    throw new ApiError({
      status: 404,
      error: 'not_found',
      message: 'Invitation not found',
    });
  }
  return {
    name: inv.name,
    company: inv.company,
    host: inv.host,
    purpose: inv.purpose,
    validFrom: inv.validFrom,
    validTo: inv.validTo,
    status: inv.status,
    siteName: state.settings.siteName,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateDeterministicQrModules(seedStr: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 3 !== 0;
    }
  }
  return grid;
}

export function getInvitationCardPngUrl(rawCode: string): string {
  const code = extractInvitationCode(rawCode).toUpperCase();
  const inv = state.invitations.find(
    (i) => i.code.toUpperCase() === code || String(i.id) === code
  );
  const guestName = inv?.name ?? 'Visitor Pass';
  const company = inv?.company ?? '';
  const host = inv?.host ?? '';
  const dateText = inv ? formatDateRange(inv.validFrom, inv.validTo, 'id') : '';
  const displayCode = inv?.code ?? code;

  const qr = generateDeterministicQrModules(displayCode);
  const cell = 7;
  const qrOffsetX = 415;
  const qrOffsetY = 64;
  let rects = '';
  for (let r = 0; r < qr.length; r++) {
    for (let c = 0; c < qr[r].length; c++) {
      if (qr[r][c]) {
        rects += `<rect x="${qrOffsetX + c * cell}" y="${qrOffsetY + r * cell}" width="${cell}" height="${cell}" fill="#0f172a"/>`;
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="290" viewBox="0 0 600 290">
    <rect width="600" height="290" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
    <rect width="600" height="52" rx="14" fill="#0f766e"/>
    <rect y="38" width="600" height="14" fill="#0f766e"/>
    <text x="24" y="32" font-family="sans-serif" font-size="16" font-weight="700" fill="#ffffff">${escapeXml(state.settings.siteName)}</text>
    <text x="576" y="31" text-anchor="end" font-family="monospace" font-size="12" font-weight="600" fill="#ccfbf1">VISITOR PASS</text>
    <text x="24" y="90" font-family="sans-serif" font-size="22" font-weight="700" fill="#0f172a">${escapeXml(guestName)}</text>
    <text x="24" y="114" font-family="sans-serif" font-size="14" fill="#475569">${escapeXml(company)}</text>
    <line x1="24" y1="138" x2="380" y2="138" stroke="#e2e8f0" stroke-width="1"/>
    <text x="24" y="164" font-family="sans-serif" font-size="11" fill="#64748b">BERTEMU DENGAN / HOST</text>
    <text x="24" y="184" font-family="sans-serif" font-size="15" font-weight="600" fill="#0f172a">${escapeXml(host)}</text>
    <text x="24" y="216" font-family="sans-serif" font-size="11" fill="#64748b">BERLAKU / VALID</text>
    <text x="24" y="236" font-family="sans-serif" font-size="14" font-weight="600" fill="#0f172a">${escapeXml(dateText)}</text>
    <rect x="403" y="52" width="171" height="171" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
    ${rects}
    <text x="488" y="246" text-anchor="middle" font-family="monospace" font-size="13" font-weight="600" fill="#0f766e">${escapeXml(displayCode)}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getInvitationCardPdfUrl(code: string): string {
  return `/api/public/invitations/${encodeURIComponent(code)}/card.pdf`;
}

// Auth endpoints
export async function login(
  username: string,
  password: string
): Promise<{ user: User }> {
  const uname = username.trim().toLowerCase();
  if (!uname || !password) {
    throw new ApiError({
      status: 401,
      error: 'bad_credentials',
      message: 'Invalid username or password',
    });
  }

  const lockInfo = state.failedLogins[uname];
  if (lockInfo?.lockedUntil && new Date(lockInfo.lockedUntil).getTime() > Date.now()) {
    throw new ApiError({
      status: 423,
      error: 'locked',
      message: 'Account temporarily locked',
      lockedUntil: lockInfo.lockedUntil,
    });
  }

  const found = state.users.find(
    (u) => u.username.toLowerCase() === uname && u.password === password
  );

  if (!found || !found.active) {
    const prevCount = state.failedLogins[uname]?.count ?? 0;
    const nextCount = prevCount + 1;
    if (nextCount >= 5 || uname === 'locked') {
      const lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      state.failedLogins[uname] = { count: nextCount, lockedUntil };
      throw new ApiError({
        status: 423,
        error: 'locked',
        message: 'Too many failed attempts',
        lockedUntil,
      });
    }
    state.failedLogins[uname] = { count: nextCount, lockedUntil: null };
    throw new ApiError({
      status: 401,
      error: 'bad_credentials',
      message: 'Invalid username or password',
    });
  }

  delete state.failedLogins[uname];
  state.loggedInUserId = found.id;
  writeCookieFlag('gb_mock_session', found.id);
  return { user: stripPassword(found) };
}

export async function logout(): Promise<{ ok: true }> {
  state.loggedInUserId = null;
  writeCookieFlag('gb_mock_session', null);
  return { ok: true };
}

export async function getMe(): Promise<{ user: User }> {
  const user = getActiveLoggedInUser();
  return { user: stripPassword(user) };
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: true }> {
  const user = getActiveLoggedInUser();
  if (user.password !== currentPassword) {
    throw new ApiError({
      status: 401,
      error: 'bad_credentials',
      message: 'Current password is incorrect',
    });
  }
  if (newPassword.length < 8) {
    throw new ApiError({
      status: 400,
      error: 'invalid',
      message: 'Password must be at least 8 characters',
    });
  }
  user.password = newPassword;
  return { ok: true };
}

// Operator endpoints
export async function scanInvitation(rawCode: string): Promise<ScanResponse> {
  const staff = getActiveLoggedInUser();
  const code = extractInvitationCode(rawCode).toUpperCase();
  const inv = state.invitations.find((i) => i.code.toUpperCase() === code);

  if (!inv) {
    return { ok: false, reason: 'not_found' };
  }
  if (inv.status === 'cancelled') {
    return { ok: false, reason: 'cancelled', invitation: { ...inv } };
  }
  if (inv.status === 'expired') {
    return { ok: false, reason: 'expired', invitation: { ...inv } };
  }

  const today = todayYmdJakarta();
  if (today < inv.validFrom) {
    return { ok: false, reason: 'not_yet_valid', invitation: { ...inv } };
  }
  if (today > inv.validTo) {
    inv.status = 'expired';
    return { ok: false, reason: 'expired', invitation: { ...inv } };
  }

  const alreadyToday = state.visits.some(
    (v) =>
      v.invitationId === inv.id &&
      todayYmdJakarta(new Date(v.checkedInAt)) === today
  );
  if (inv.status === 'used' || alreadyToday) {
    return { ok: false, reason: 'already_today', invitation: { ...inv } };
  }

  inv.status = 'used';
  const nowIso = new Date().toISOString();
  let visitor = inv.phone
    ? state.visitors.find((v) => v.phone === inv.phone)
    : state.visitors.find((v) => v.name.toLowerCase() === inv.name.toLowerCase());
  if (!visitor) {
    visitor = {
      id: state.nextVisitorId++,
      name: inv.name,
      company: inv.company,
      phone: inv.phone,
      lastHost: inv.host,
      lastPurpose: inv.purpose,
      lastVisitAt: nowIso,
    };
    state.visitors.push(visitor);
  } else {
    visitor.lastHost = inv.host;
    visitor.lastPurpose = inv.purpose;
    visitor.lastVisitAt = nowIso;
  }

  const visit: Visit = {
    id: state.nextVisitId++,
    visitorId: visitor.id,
    name: inv.name,
    company: inv.company,
    phone: inv.phone,
    host: inv.host,
    purpose: inv.purpose,
    peopleCount: 1,
    type: 'invited',
    checkedInAt: nowIso,
    enteredBy: staff.name,
    invitationId: inv.id,
    device: null,
  };
  state.visits.unshift(visit);

  return {
    ok: true,
    visit: { ...visit },
    invitation: { ...inv },
  };
}

export async function listTodayVisits(): Promise<{ items: Visit[] }> {
  getActiveLoggedInUser();
  const today = todayYmdJakarta();
  const items = state.visits
    .filter((v) => todayYmdJakarta(new Date(v.checkedInAt)) === today)
    .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt))
    .map((v) => ({ ...v }));
  return { items };
}

export async function searchVisitors(
  q: string
): Promise<{ items: VisitorSummary[] }> {
  getActiveLoggedInUser();
  const trimmed = q.trim().toLowerCase();
  if (trimmed.length < 2) {
    return { items: [] };
  }
  const items = state.visitors
    .filter(
      (v) =>
        v.name.toLowerCase().includes(trimmed) ||
        v.company.toLowerCase().includes(trimmed) ||
        (v.phone ?? '').includes(trimmed)
    )
    .slice(0, 20)
    .map((v) => ({ ...v }));
  return { items };
}

export async function createWalkinVisit(
  body: WalkinBody
): Promise<{ visit: Visit }> {
  const staff = getActiveLoggedInUser();
  const fields: Record<string, string> = {};
  if (!body.name.trim()) fields.name = 'Required';
  if (!body.company.trim()) fields.company = 'Required';
  if (!body.host.trim()) fields.host = 'Required';
  if (!body.purpose.trim()) fields.purpose = 'Required';
  if (!Number.isFinite(body.peopleCount) || body.peopleCount < 1) {
    fields.peopleCount = 'Must be at least 1';
  }
  if (Object.keys(fields).length > 0) {
    throw new ApiError({
      status: 400,
      error: 'invalid',
      message: 'Invalid walk-in details',
      fields,
    });
  }

  const normPhone = body.phone?.trim() ? normalizePhone(body.phone) : null;
  let visitor = body.visitorId
    ? state.visitors.find((v) => v.id === body.visitorId)
    : normPhone
      ? state.visitors.find((v) => v.phone === normPhone)
      : undefined;

  const nowIso = new Date().toISOString();
  if (!visitor) {
    visitor = {
      id: state.nextVisitorId++,
      name: body.name.trim(),
      company: body.company.trim(),
      phone: normPhone,
      lastHost: body.host.trim(),
      lastPurpose: body.purpose.trim(),
      lastVisitAt: nowIso,
    };
    state.visitors.push(visitor);
  } else {
    visitor.name = body.name.trim();
    visitor.company = body.company.trim();
    if (normPhone) visitor.phone = normPhone;
    visitor.lastHost = body.host.trim();
    visitor.lastPurpose = body.purpose.trim();
    visitor.lastVisitAt = nowIso;
  }

  const visit: Visit = {
    id: state.nextVisitId++,
    visitorId: visitor.id,
    name: visitor.name,
    company: visitor.company,
    phone: visitor.phone,
    host: body.host.trim(),
    purpose: body.purpose.trim(),
    peopleCount: Math.max(1, Math.floor(body.peopleCount)),
    type: 'operator',
    checkedInAt: nowIso,
    enteredBy: staff.name,
    invitationId: null,
    device: null,
  };
  state.visits.unshift(visit);
  return { visit: { ...visit } };
}

// Admin endpoints
export async function getDashboard(): Promise<DashboardStats> {
  requireAdmin();
  const today = todayYmdJakarta();
  const weekStart = ymdOffset(-6);
  const monthPrefix = today.slice(0, 7);

  let todayCount = 0;
  let weekCount = 0;
  let monthCount = 0;
  for (const v of state.visits) {
    const ymd = todayYmdJakarta(new Date(v.checkedInAt));
    if (ymd === today) todayCount++;
    if (ymd >= weekStart && ymd <= today) weekCount++;
    if (ymd.startsWith(monthPrefix)) monthCount++;
  }
  return { today: todayCount, week: weekCount, month: monthCount };
}

export async function listVisits(
  filters: VisitsFilter = {}
): Promise<{ items: Visit[]; total: number }> {
  requireAdmin();
  const q = (filters.q ?? '').trim().toLowerCase();
  const filtered = state.visits.filter((v) => {
    if (q) {
      const hit =
        v.name.toLowerCase().includes(q) ||
        v.company.toLowerCase().includes(q) ||
        (v.phone ?? '').includes(q) ||
        v.host.toLowerCase().includes(q);
      if (!hit) return false;
    }
    const ymd = todayYmdJakarta(new Date(v.checkedInAt));
    if (filters.from && ymd < filters.from) return false;
    if (filters.to && ymd > filters.to) return false;
    if (filters.type && v.type !== filters.type) return false;
    if (filters.host && v.host !== filters.host) return false;
    return true;
  });

  filtered.sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(1, filters.pageSize ?? 50);
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize).map((v) => ({ ...v })),
    total: filtered.length,
  };
}

export function getVisitsExportUrl(filters: VisitsFilter = {}): string {
  const sp = new URLSearchParams();
  if (filters.q) sp.set('q', filters.q);
  if (filters.from) sp.set('from', filters.from);
  if (filters.to) sp.set('to', filters.to);
  if (filters.type) sp.set('type', filters.type);
  if (filters.host) sp.set('host', filters.host);
  const qs = sp.toString();
  return `/api/admin/visits/export.xlsx${qs ? `?${qs}` : ''}`;
}

export async function updateVisit(
  id: number,
  body: AdminUpdateVisitBody
): Promise<{ visit: Visit }> {
  requireAdmin();
  const visit = state.visits.find((v) => v.id === id);
  if (!visit) {
    throw new ApiError({
      status: 404,
      error: 'not_found',
      message: 'Visit not found',
    });
  }
  if (body.name !== undefined) {
    if (!body.name.trim()) {
      throw new ApiError({ status: 400, error: 'invalid', message: 'Name is required' });
    }
    visit.name = body.name.trim();
  }
  if (body.company !== undefined) {
    if (!body.company.trim()) {
      throw new ApiError({ status: 400, error: 'invalid', message: 'Company is required' });
    }
    visit.company = body.company.trim();
  }
  if (body.phone !== undefined) {
    visit.phone = body.phone ? normalizePhone(body.phone) : null;
  }
  if (body.host !== undefined) {
    visit.host = body.host.trim() || visit.host;
  }
  if (body.purpose !== undefined) {
    visit.purpose = body.purpose.trim() || visit.purpose;
  }
  if (body.peopleCount !== undefined) {
    if (!Number.isFinite(body.peopleCount) || body.peopleCount < 1) {
      throw new ApiError({ status: 400, error: 'invalid', message: 'People count must be >= 1' });
    }
    visit.peopleCount = Math.floor(body.peopleCount);
  }
  return { visit: { ...visit } };
}

export async function deleteVisit(id: number): Promise<{ ok: true }> {
  requireAdmin();
  const idx = state.visits.findIndex((v) => v.id === id);
  if (idx === -1) {
    throw new ApiError({
      status: 404,
      error: 'not_found',
      message: 'Visit not found',
    });
  }
  state.visits.splice(idx, 1);
  return { ok: true };
}

export async function listInvitations(
  filters: InvitationsFilter = {}
): Promise<{ items: Invitation[]; total: number }> {
  requireInvitationAccess();
  const q = (filters.q ?? '').trim().toLowerCase();
  const filtered = state.invitations.filter((inv) => {
    if (q) {
      const hit =
        inv.name.toLowerCase().includes(q) ||
        inv.company.toLowerCase().includes(q) ||
        inv.host.toLowerCase().includes(q) ||
        inv.code.toLowerCase().includes(q) ||
        (inv.email ?? '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (filters.status && inv.status !== filters.status) return false;
    return true;
  });

  filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(1, filters.pageSize ?? 20);
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize).map((inv) => ({ ...inv })),
    total: filtered.length,
  };
}

export async function createInvitation(
  body: CreateInvitationBody
): Promise<{ invitation: Invitation }> {
  requireInvitationAccess();
  const fields: Record<string, string> = {};
  if (!body.name.trim()) fields.name = 'Required';
  if (!body.company.trim()) fields.company = 'Required';
  if (!body.host.trim()) fields.host = 'Required';
  if (!body.purpose.trim()) fields.purpose = 'Required';
  if (!body.validFrom) fields.validFrom = 'Required';
  if (!body.validTo) fields.validTo = 'Required';
  if (body.validFrom && body.validTo && body.validTo < body.validFrom) {
    fields.validTo = 'End date must be on or after start date';
  }
  if (body.sendEmail && !body.email?.trim()) {
    fields.email = 'Email is required to send invitation';
  }
  if (Object.keys(fields).length > 0) {
    throw new ApiError({
      status: 400,
      error: 'invalid',
      message: 'Please check the invitation fields',
      fields,
    });
  }

  const id = state.nextInvitationId++;
  const code = `INV-${String(id).padStart(4, '0')}`;
  const today = todayYmdJakarta();
  let status: InvitationStatus = 'waiting';
  if (body.validTo < today) status = 'expired';

  const nowIso = new Date().toISOString();
  const emailTrimmed = body.email?.trim() || null;
  const shouldFailEmail =
    body.sendEmail && emailTrimmed && emailTrimmed.toLowerCase().includes('fail');

  const inv: MockInvitationRecord = {
    id,
    code,
    name: body.name.trim(),
    company: body.company.trim(),
    email: emailTrimmed,
    phone: body.phone?.trim() ? normalizePhone(body.phone) : null,
    host: body.host.trim(),
    purpose: body.purpose.trim(),
    validFrom: body.validFrom,
    validTo: body.validTo,
    status,
    emailSentAt: body.sendEmail && !shouldFailEmail ? nowIso : null,
    createdAt: nowIso,
  };
  state.invitations.unshift(inv);

  if (shouldFailEmail) {
    throw new ApiError({
      status: 502,
      error: 'email_failed',
      message: 'SMTP server rejected recipient address',
      invitation: { ...inv },
    });
  }

  return { invitation: { ...inv } };
}

export async function resendInvitation(
  id: number
): Promise<{ invitation: Invitation }> {
  requireInvitationAccess();
  const inv = state.invitations.find((i) => i.id === id);
  if (!inv) {
    throw new ApiError({ status: 404, error: 'not_found', message: 'Invitation not found' });
  }
  if (!inv.email) {
    throw new ApiError({
      status: 400,
      error: 'no_email',
      message: 'This invitation has no email address',
    });
  }
  if (inv.email.toLowerCase().includes('fail')) {
    throw new ApiError({
      status: 502,
      error: 'email_failed',
      message: 'SMTP connection timed out',
    });
  }
  inv.emailSentAt = new Date().toISOString();
  return { invitation: { ...inv } };
}

export async function cancelInvitation(
  id: number
): Promise<{ invitation: Invitation }> {
  requireInvitationAccess();
  const inv = state.invitations.find((i) => i.id === id);
  if (!inv) {
    throw new ApiError({ status: 404, error: 'not_found', message: 'Invitation not found' });
  }
  inv.status = 'cancelled';
  return { invitation: { ...inv } };
}

export function getAdminInvitationCardPdfUrl(id: number): string {
  return `/api/admin/invitations/${id}/card.pdf`;
}

export async function downloadSelectedCardsPdf(_ids: number[]): Promise<void> {
  // Handled with mock download toast in UI when USE_MOCK is true
}

export async function listUsers(): Promise<{ items: User[] }> {
  requireAdmin();
  return { items: state.users.map(stripPassword) };
}

export async function createUser(
  body: CreateUserBody
): Promise<{ user: User }> {
  requireAdmin();
  const username = body.username.trim();
  if (!body.name.trim() || !username || body.password.length < 8) {
    throw new ApiError({
      status: 400,
      error: 'invalid',
      message: 'Name, username, and password (min 8 chars) are required',
    });
  }
  if (state.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    throw new ApiError({
      status: 409,
      error: 'username_taken',
      message: 'Username already exists',
    });
  }
  const newUser: MockUserRecord = {
    id: state.nextUserId++,
    name: body.name.trim(),
    username,
    role: body.role,
    active: true,
    password: body.password,
  };
  state.users.push(newUser);
  return { user: stripPassword(newUser) };
}

export async function updateUser(
  id: number,
  body: UpdateUserBody
): Promise<{ user: User }> {
  requireAdmin();
  const target = state.users.find((u) => u.id === id);
  if (!target) {
    throw new ApiError({ status: 404, error: 'not_found', message: 'User not found' });
  }

  const activeAdmins = state.users.filter((u) => u.role === 'admin' && u.active);
  const isLastActiveAdmin =
    target.role === 'admin' && target.active && activeAdmins.length <= 1;

  if (
    isLastActiveAdmin &&
    ((body.role !== undefined && body.role !== 'admin') || body.active === false)
  ) {
    throw new ApiError({
      status: 400,
      error: 'last_admin',
      message: 'Cannot demote or deactivate the last active admin',
    });
  }

  if (body.name !== undefined) target.name = body.name.trim() || target.name;
  if (body.role !== undefined) target.role = body.role;
  if (body.active !== undefined) target.active = body.active;
  if (body.password !== undefined) {
    if (body.password.length < 8) {
      throw new ApiError({
        status: 400,
        error: 'invalid',
        message: 'Password must be at least 8 characters',
      });
    }
    target.password = body.password;
  }

  return { user: stripPassword(target) };
}

export async function getSettings(): Promise<Settings> {
  requireAdmin();
  return {
    ...state.settings,
    hosts: state.settings.hosts.map((h) => ({ ...h })),
    purposes: [...state.settings.purposes],
    smtp: { ...state.settings.smtp },
  };
}

export async function updateSettings(
  body: UpdateSettingsBody
): Promise<Settings> {
  requireAdmin();
  if (!body.siteName.trim() || body.retentionDays < 0 || body.duplicateWindowMinutes < 0) {
    throw new ApiError({
      status: 400,
      error: 'invalid',
      message: 'Invalid settings values',
    });
  }
  state.settings = {
    logoUrl: state.settings.logoUrl,
    siteName: body.siteName.trim(),
    retentionDays: Math.floor(body.retentionDays),
    duplicateWindowMinutes: Math.floor(body.duplicateWindowMinutes),
    operatorsCanInvite: body.operatorsCanInvite,
    hosts: body.hosts
      .filter((h) => h.name.trim())
      .map((h) => ({ name: h.name.trim(), department: h.department.trim() })),
    purposes: body.purposes.map((p) => p.trim()).filter(Boolean),
    smtp: {
      host: body.smtp.host.trim(),
      port: Number(body.smtp.port) || 587,
      secure: body.smtp.secure,
      user: body.smtp.user.trim(),
      from: body.smtp.from.trim(),
      passwordSet: state.settings.smtp.passwordSet || Boolean(body.smtp.password),
    },
  };
  return getSettings();
}

export async function sendTestEmail(to: string): Promise<{ ok: true }> {
  requireAdmin();
  if (!to.trim() || !to.includes('@')) {
    throw new ApiError({
      status: 502,
      error: 'email_failed',
      message: 'Invalid recipient email address',
    });
  }
  if (to.toLowerCase().includes('fail')) {
    throw new ApiError({
      status: 502,
      error: 'email_failed',
      message: 'SMTP authentication failed (simulated)',
    });
  }
  return { ok: true };
}

export async function uploadLogo(file: File): Promise<Settings> {
  requireAdmin();
  state.settings.logoUrl = URL.createObjectURL(file);
  return getSettings();
}

export async function removeLogo(): Promise<Settings> {
  requireAdmin();
  state.settings.logoUrl = null;
  return getSettings();
}

export function getPosterPdfUrl(): string {
  return '/api/admin/poster.pdf';
}
