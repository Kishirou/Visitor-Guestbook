export type Lang = "id" | "en";
export type Role = "operator" | "admin";
export type VisitType = "self" | "returning" | "invited" | "operator";
export type InvitationStatus = "waiting" | "used" | "expired" | "cancelled";

export interface Host {
  name: string;
  department: string;
}

export interface SiteInfo {
  siteName: string;
  logoUrl: string | null;
  hosts: Host[];          // shown in the "who are you visiting" picker
  purposes: string[];     // e.g. ["Meeting","Delivery","Interview","Contractor","Other"]
}

export interface Visit {
  id: number;
  visitorId: number;
  name: string;
  company: string;
  phone: string | null;   // normalised, e.g. "6281234567890"
  host: string;           // host name as text, or the typed "Other" name
  purpose: string;
  peopleCount: number;    // >= 1
  type: VisitType;
  checkedInAt: string;    // ISO UTC
  enteredBy: string | null;     // operator/admin name for type "operator" and "invited"
  invitationId: number | null;
  device: string | null;  // e.g. "Android · Chrome"
}

export interface VisitorSummary {
  id: number;
  name: string;
  company: string;
  phone: string | null;
  lastHost: string | null;
  lastPurpose: string | null;
  lastVisitAt: string | null;
}

export interface Invitation {
  id: number;
  name: string;
  company: string;
  email: string | null;
  phone: string | null;
  host: string;
  purpose: string;
  validFrom: string;
  validTo: string;   // YYYY-MM-DD
  status: InvitationStatus;
  emailSentAt: string | null;
  createdAt: string;
  code?: string;     // optional code used by mock/invitation views
}

export interface User {
  id: number;
  name: string;
  username: string;
  role: Role;
  active: boolean;
}

export interface Settings {
  siteName: string;
  logoUrl: string | null;
  retentionDays: number;          // 0 = keep forever; default 90
  duplicateWindowMinutes: number; // default 10
  operatorsCanInvite: boolean;    // default false
  hosts: Host[];
  purposes: string[];
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    passwordSet: boolean;
  };
}

export class ApiError extends Error {
  status: number;
  error: string;
  fields?: Record<string, string>;
  lockedUntil?: string;
  invitation?: Invitation;

  constructor(params: {
    status: number;
    error: string;
    message: string;
    fields?: Record<string, string>;
    lockedUntil?: string;
    invitation?: Invitation;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.error = params.error;
    this.fields = params.fields;
    this.lockedUntil = params.lockedUntil;
    this.invitation = params.invitation;
  }
}

export type AutoCheckinResponse =
  | { status: 'checked_in' | 'already'; visit: Visit; editableUntil: string }
  | { status: 'unknown' };

export interface CheckinBody {
  name: string;
  company: string;
  phone: string;
  host: string;
  hostIsOther: boolean;
  purpose: string;
  peopleCount: number;
  remember: boolean;
}

export interface CheckinResponse {
  status: 'checked_in' | 'already';
  visit: Visit;
  editableUntil: string;
}

export interface UpdateMyVisitBody {
  host: string;
  hostIsOther: boolean;
  purpose: string;
  peopleCount: number;
}

export interface LookupBody {
  phone: string;
  name: string;
  remember: boolean;
}

export type LookupResponse =
  | {
      found: true;
      prefill: {
        name: string;
        company: string;
        host: string;
        hostIsOther: boolean;
        purpose: string;
      };
    }
  | { found: false };

export interface PublicInvitationInfo {
  name: string;
  company: string;
  host: string;
  purpose: string;
  validFrom: string;
  validTo: string;
  status: InvitationStatus;
  siteName: string;
}

export type ScanReason =
  | 'not_found'
  | 'not_yet_valid'
  | 'expired'
  | 'cancelled'
  | 'already_today';

export type ScanResponse =
  | { ok: true; visit: Visit; invitation: Invitation }
  | { ok: false; reason: ScanReason; invitation?: Invitation };

export interface WalkinBody {
  visitorId?: number;
  name: string;
  company: string;
  phone?: string;
  host: string;
  hostIsOther: boolean;
  purpose: string;
  peopleCount: number;
}

export interface DashboardStats {
  today: number;
  week: number;
  month: number;
}

export interface VisitsFilter {
  q?: string;
  from?: string;
  to?: string;
  type?: VisitType | '';
  host?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminUpdateVisitBody {
  name?: string;
  company?: string;
  phone?: string | null;
  host?: string;
  purpose?: string;
  peopleCount?: number;
}

export interface InvitationsFilter {
  q?: string;
  status?: InvitationStatus | '';
  page?: number;
  pageSize?: number;
}

export interface CreateInvitationBody {
  name: string;
  company: string;
  email?: string;
  phone?: string;
  host: string;
  hostIsOther: boolean;
  purpose: string;
  validFrom: string;
  validTo: string;
  sendEmail: boolean;
}

export interface CreateUserBody {
  name: string;
  username: string;
  role: Role;
  password: string;
}

export interface UpdateUserBody {
  name?: string;
  role?: Role;
  active?: boolean;
  password?: string;
}

export interface UpdateSettingsBody {
  siteName: string;
  logoUrl: string | null;
  retentionDays: number;
  duplicateWindowMinutes: number;
  operatorsCanInvite: boolean;
  hosts: Host[];
  purposes: string[];
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    password?: string;
  };
}
