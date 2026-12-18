import {
  AdminUpdateVisitBody,
  ApiError,
  AutoCheckinResponse,
  CheckinBody,
  CheckinResponse,
  CreateInvitationBody,
  CreateUserBody,
  DashboardStats,
  Invitation,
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
  VisitorSummary,
  VisitsFilter,
  WalkinBody,
} from './types';

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
    headers.set('X-Requested-With', 'guestbook');
  }

  const res = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let payload: {
      error?: string;
      message?: string;
      fields?: Record<string, string>;
      lockedUntil?: string;
      invitation?: Invitation;
    } = {};
    try {
      payload = await res.json();
    } catch {
      // Non-JSON error response
    }
    throw new ApiError({
      status: res.status,
      error: payload.error ?? 'unknown_error',
      message: payload.message ?? res.statusText ?? 'Request failed',
      fields: payload.fields,
      lockedUntil: payload.lockedUntil,
      invitation: payload.invitation,
    });
  }

  return res.json() as Promise<T>;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

// Public endpoints
export async function getSite(): Promise<SiteInfo> {
  return request<SiteInfo>('/api/public/site');
}

export async function autoCheckin(): Promise<AutoCheckinResponse> {
  return request<AutoCheckinResponse>('/api/public/checkin/auto', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function checkin(body: CheckinBody): Promise<CheckinResponse> {
  return request<CheckinResponse>('/api/public/checkin', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateMyVisit(
  id: number,
  body: UpdateMyVisitBody
): Promise<{ visit: Visit }> {
  return request<{ visit: Visit }>(`/api/public/visits/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function lookupVisitor(body: LookupBody): Promise<LookupResponse> {
  return request<LookupResponse>('/api/public/lookup', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function forget(): Promise<{ ok: true }> {
  return request<{ ok: true }>('/api/public/forget', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function getPublicInvitation(code: string): Promise<PublicInvitationInfo> {
  return request<PublicInvitationInfo>(
    `/api/public/invitations/${encodeURIComponent(code)}`
  );
}

export function getInvitationCardPngUrl(code: string): string {
  return `/api/public/invitations/${encodeURIComponent(code)}/card.png`;
}

export function getInvitationCardPdfUrl(code: string): string {
  return `/api/public/invitations/${encodeURIComponent(code)}/card.pdf`;
}

// Auth endpoints
export async function login(
  username: string,
  password: string
): Promise<{ user: User }> {
  return request<{ user: User }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function logout(): Promise<{ ok: true }> {
  return request<{ ok: true }>('/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function getMe(): Promise<{ user: User }> {
  return request<{ user: User }>('/api/auth/me');
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: true }> {
  return request<{ ok: true }>('/api/auth/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// Operator endpoints
export async function scanInvitation(code: string): Promise<ScanResponse> {
  return request<ScanResponse>('/api/staff/scan', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function listTodayVisits(): Promise<{ items: Visit[] }> {
  return request<{ items: Visit[] }>('/api/staff/visits/today');
}

export async function searchVisitors(
  q: string
): Promise<{ items: VisitorSummary[] }> {
  return request<{ items: VisitorSummary[] }>(
    `/api/staff/visitors/search${buildQuery({ q })}`
  );
}

export async function createWalkinVisit(
  body: WalkinBody
): Promise<{ visit: Visit }> {
  return request<{ visit: Visit }>('/api/staff/visits', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// Admin endpoints
export async function getDashboard(): Promise<DashboardStats> {
  return request<DashboardStats>('/api/admin/dashboard');
}

export async function listVisits(
  filters: VisitsFilter = {}
): Promise<{ items: Visit[]; total: number }> {
  const qs = buildQuery({
    q: filters.q,
    from: filters.from,
    to: filters.to,
    type: filters.type,
    host: filters.host,
    page: filters.page ?? 1,
    pageSize: filters.pageSize ?? 50,
  });
  return request<{ items: Visit[]; total: number }>(`/api/admin/visits${qs}`);
}

export function getVisitsExportUrl(filters: VisitsFilter = {}): string {
  const qs = buildQuery({
    q: filters.q,
    from: filters.from,
    to: filters.to,
    type: filters.type,
    host: filters.host,
  });
  return `/api/admin/visits/export.xlsx${qs}`;
}

export async function updateVisit(
  id: number,
  body: AdminUpdateVisitBody
): Promise<{ visit: Visit }> {
  return request<{ visit: Visit }>(`/api/admin/visits/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function deleteVisit(id: number): Promise<{ ok: true }> {
  return request<{ ok: true }>(`/api/admin/visits/${id}`, {
    method: 'DELETE',
  });
}

export async function listInvitations(
  filters: InvitationsFilter = {}
): Promise<{ items: Invitation[]; total: number }> {
  const qs = buildQuery({
    q: filters.q,
    status: filters.status,
    page: filters.page ?? 1,
    pageSize: filters.pageSize ?? 20,
  });
  return request<{ items: Invitation[]; total: number }>(
    `/api/admin/invitations${qs}`
  );
}

export async function createInvitation(
  body: CreateInvitationBody
): Promise<{ invitation: Invitation }> {
  return request<{ invitation: Invitation }>('/api/admin/invitations', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function resendInvitation(
  id: number
): Promise<{ invitation: Invitation }> {
  return request<{ invitation: Invitation }>(
    `/api/admin/invitations/${id}/resend`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export async function cancelInvitation(
  id: number
): Promise<{ invitation: Invitation }> {
  return request<{ invitation: Invitation }>(
    `/api/admin/invitations/${id}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export function getAdminInvitationCardPdfUrl(id: number): string {
  return `/api/admin/invitations/${id}/card.pdf`;
}

export async function downloadSelectedCardsPdf(ids: number[]): Promise<void> {
  const res = await fetch('/api/admin/invitations/cards.pdf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'guestbook',
    },
    credentials: 'include',
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    throw new ApiError({
      status: res.status,
      error: 'download_failed',
      message: res.statusText || 'Failed to download cards PDF',
    });
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'invitation-cards.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function listUsers(): Promise<{ items: User[] }> {
  return request<{ items: User[] }>('/api/admin/users');
}

export async function createUser(
  body: CreateUserBody
): Promise<{ user: User }> {
  return request<{ user: User }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateUser(
  id: number,
  body: UpdateUserBody
): Promise<{ user: User }> {
  return request<{ user: User }>(`/api/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function getSettings(): Promise<Settings> {
  return request<Settings>('/api/admin/settings');
}

export async function updateSettings(
  body: UpdateSettingsBody
): Promise<Settings> {
  return request<Settings>('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

/** Stores the logo on the server (PNG, JPG or WebP, up to 1 MB). */
export async function uploadLogo(file: File): Promise<Settings> {
  return request<Settings>('/api/admin/settings/logo', {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
}

export async function removeLogo(): Promise<Settings> {
  return request<Settings>('/api/admin/settings/logo', { method: 'DELETE' });
}

export async function sendTestEmail(to: string): Promise<{ ok: true }> {
  return request<{ ok: true }>('/api/admin/settings/test-email', {
    method: 'POST',
    body: JSON.stringify({ to }),
  });
}

export function getPosterPdfUrl(): string {
  return '/api/admin/poster.pdf';
}
