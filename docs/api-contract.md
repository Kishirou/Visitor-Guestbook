# Visitor Guestbook — API contract

The one agreement between the frontend (made in Google AI Studio) and the backend (Node.js). Both sides follow it exactly; change it here first.

- All endpoints are under `/api`, JSON in and out (`Content-Type: application/json`), except files.
- Errors: HTTP 4xx/5xx with `{ "error": "<code>", "message": "<human text>" }`. Codes are listed per endpoint.
- Staff requests (everything under `/api/auth`, `/api/staff`, `/api/admin`) that change something (POST, PUT, PATCH, DELETE) must send the header `X-Requested-With: guestbook`. Missing → `403 csrf`.
- Cookies are set by the server and sent automatically (`credentials: "include"`): `gb_session` (staff login) and `gb_device` (remembered phone). The frontend never reads them.
- Times are ISO 8601 strings in UTC (`2026-12-18T02:47:00.000Z`); the frontend shows them in Asia/Jakarta. Dates without a time are `YYYY-MM-DD`.
- Visit `type`: `"self"` | `"returning"` | `"invited"` | `"operator"`.

## Shared types

```ts
type Lang = "id" | "en";
type Role = "operator" | "admin";
type VisitType = "self" | "returning" | "invited" | "operator";
type InvitationStatus = "waiting" | "used" | "expired" | "cancelled";

interface Host { name: string; department: string }

interface SiteInfo {
  siteName: string;
  logoUrl: string | null;
  hosts: Host[];          // shown in the "who are you visiting" picker
  purposes: string[];     // e.g. ["Meeting","Delivery","Interview","Contractor","Other"]
}

interface Visit {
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

interface VisitorSummary {
  id: number; name: string; company: string; phone: string | null;
  lastHost: string | null; lastPurpose: string | null; lastVisitAt: string | null;
}

interface Invitation {
  id: number; name: string; company: string;
  email: string | null; phone: string | null;
  host: string; purpose: string;
  validFrom: string; validTo: string;   // YYYY-MM-DD
  status: InvitationStatus;
  emailSentAt: string | null;
  createdAt: string;
}

interface User { id: number; name: string; username: string; role: Role; active: boolean }

interface Settings {
  siteName: string;
  logoUrl: string | null;
  retentionDays: number;          // 0 = keep forever; default 90
  duplicateWindowMinutes: number; // default 10
  operatorsCanInvite: boolean;    // default false
  hosts: Host[];
  purposes: string[];
  smtp: { host: string; port: number; secure: boolean; user: string; from: string; passwordSet: boolean };
}
```

## Public (no login)

| Method & path | Body / query | Success | Errors |
| --- | --- | --- | --- |
| GET `/api/public/site` | — | `SiteInfo` | — |
| POST `/api/public/checkin/auto` | `{}` | `{ status: "checked_in" \| "already", visit: Visit, editableUntil: string }` when `gb_device` is a remembered phone; `{ status: "unknown" }` otherwise | — |
| POST `/api/public/checkin` | `{ name, company, phone, host, hostIsOther: boolean, purpose, peopleCount, remember: boolean }` | `{ status: "checked_in" \| "already", visit, editableUntil }`; sets `gb_device` when `remember` | `400 invalid` (+ `fields: {name?: string, …}`), `429 rate_limited` |
| PATCH `/api/public/visits/:id` | `{ host, hostIsOther, purpose, peopleCount }` | `{ visit }` | `403 not_yours`, `409 edit_window_closed` (after 15 min) |
| POST `/api/public/lookup` | `{ phone, name, remember: boolean }` | `{ found: true, prefill: { name, company, host, hostIsOther, purpose } }` or `{ found: false }` | `429 rate_limited` |
| POST `/api/public/forget` | `{}` | `{ ok: true }` (removes this phone's link, clears `gb_device`) | — |
| GET `/api/public/invitations/:code` | — | `{ name, company, host, purpose, validFrom, validTo, status, siteName }` | `404 not_found` |
| GET `/api/public/invitations/:code/card.png` | — | PNG image (600 px wide) | `404 not_found` |
| GET `/api/public/invitations/:code/card.pdf` | — | PDF (A5) | `404 not_found` |

## Staff login

| Method & path | Body | Success | Errors |
| --- | --- | --- | --- |
| POST `/api/auth/login` | `{ username, password }` | `{ user: User }`, sets `gb_session` | `401 bad_credentials`, `423 locked` (+ `lockedUntil`), `429 rate_limited` |
| POST `/api/auth/logout` | `{}` | `{ ok: true }` | — |
| GET `/api/auth/me` | — | `{ user: User }` | `401 not_logged_in` |
| POST `/api/auth/password` | `{ currentPassword, newPassword }` (min 8 chars) | `{ ok: true }` | `400 invalid`, `401 bad_credentials` |

## Operator (role operator or admin)

| Method & path | Body / query | Success | Errors |
| --- | --- | --- | --- |
| POST `/api/staff/scan` | `{ code }` — a bare code or a full invitation URL | `{ ok: true, visit: Visit, invitation: Invitation }` | `200 { ok: false, reason: "not_found" \| "not_yet_valid" \| "expired" \| "cancelled" \| "already_today", invitation?: Invitation }` |
| GET `/api/staff/visits/today` | — | `{ items: Visit[] }` newest first | — |
| GET `/api/staff/visitors/search` | `?q=` (min 2 chars; name, company or phone) | `{ items: VisitorSummary[] }` max 20 | — |
| POST `/api/staff/visits` | `{ visitorId?: number, name, company, phone?: string, host, hostIsOther, purpose, peopleCount }` | `{ visit }` (type `"operator"`) | `400 invalid` |

Operators may also use the invitation endpoints below when `operatorsCanInvite` is true.

## Admin (role admin)

| Method & path | Body / query | Success | Errors |
| --- | --- | --- | --- |
| GET `/api/admin/dashboard` | — | `{ today: number, week: number, month: number }` (visits) | — |
| GET `/api/admin/visits` | `?q&from&to&type&host&page=1&pageSize=50` | `{ items: Visit[], total: number }` newest first | — |
| GET `/api/admin/visits/export.xlsx` | same filters | `.xlsx` file | — |
| PATCH `/api/admin/visits/:id` | any of `{ name, company, phone, host, purpose, peopleCount }` | `{ visit }` | `404 not_found`, `400 invalid` |
| DELETE `/api/admin/visits/:id` | — | `{ ok: true }` | `404 not_found` |
| GET `/api/admin/invitations` | `?q&status&page&pageSize` | `{ items: Invitation[], total }` | — |
| POST `/api/admin/invitations` | `{ name, company, email?: string, phone?: string, host, hostIsOther, purpose, validFrom, validTo, sendEmail: boolean }` | `{ invitation }` | `400 invalid` (email required when `sendEmail`), `502 email_failed` (invitation is still created) |
| POST `/api/admin/invitations/:id/resend` | `{}` | `{ invitation }` | `400 no_email`, `502 email_failed` |
| POST `/api/admin/invitations/:id/cancel` | `{}` | `{ invitation }` | — |
| GET `/api/admin/invitations/:id/card.pdf` | — | PDF (A5) | — |
| POST `/api/admin/invitations/cards.pdf` | `{ ids: number[] }` | PDF, two cards per A4 page | — |
| GET `/api/admin/users` | — | `{ items: User[] }` | — |
| POST `/api/admin/users` | `{ name, username, role, password }` | `{ user }` | `409 username_taken`, `400 invalid` |
| PATCH `/api/admin/users/:id` | any of `{ name, role, active, password }` | `{ user }` | `400 last_admin` (can't demote or deactivate the last active admin) |
| GET `/api/admin/settings` | — | `Settings` | — |
| PUT `/api/admin/settings` | `Settings` without `smtp.passwordSet`, plus optional `smtp.password` | `Settings` | `400 invalid` |
| POST `/api/admin/settings/test-email` | `{ to }` | `{ ok: true }` | `502 email_failed` (+ `message`) |
| GET `/api/admin/poster.pdf` | — | A4 PDF poster with the check-in QR | — |
