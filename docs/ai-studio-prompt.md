Build the frontend of a web app called **Visitor Guestbook**: a digital replacement for the paper guestbook at an office entrance in Indonesia. Visitors scan a QR code on a poster with their phone and check in; returning visitors are checked in instantly; invited guests get a personal QR code that the receptionist scans; staff see and manage the visit log.

Build the frontend only. A separate Node.js + MySQL backend will provide the real API later, so all data goes through one API module that I can switch from mock data to the real server. Do not call the Gemini API or any other outside service.

## Tech

- React + TypeScript + Tailwind CSS, React Router for pages.
- All server calls go through `src/api/` and nowhere else:
  - `src/api/types.ts` — the types in the API contract below, copied exactly.
  - `src/api/client.ts` — one exported async function per endpoint in the contract (for example `getSite()`, `autoCheckin()`, `checkin(body)`, `scanInvitation(code)`, `listVisits(filters)`). Each uses `fetch("/api…", { credentials: "include" })`, sends `X-Requested-With: guestbook` on POST/PUT/PATCH/DELETE, and throws an `ApiError { status, error, message, fields? }` when the response is not OK.
  - `src/api/mock.ts` — the same functions with the same signatures, backed by in-memory sample data (about 40 visits over the last 10 days, 8 visitors, 6 invitations in every status, 5 hosts across 3 departments, 3 users). Simulate cookies with variables: a "remembered phone" flag, a logged-in user.
  - `src/api/index.ts` — re-exports either `client` or `mock`, chosen by one constant `USE_MOCK` in `src/api/config.ts` (true for now).
  - File downloads (`.xlsx`, `.pdf`, card PNG) are plain links or `window.open` to the contract's URLs; in mock mode show a toast "Download available when connected to the server".
- Two languages, Indonesian (default) and English, switchable on every page with an "ID | EN" toggle, remembered in localStorage. Every visible string comes from `src/i18n/id.ts` and `src/i18n/en.ts`.
- Times are shown in Asia/Jakarta (WIB), 24-hour, e.g. "18 Des 2026, 09:47".
- No other UI library beyond Tailwind and a small icon set (lucide-react). Keep components small, one per file, in `src/pages/` and `src/components/`.

## Look

Clean and professional, suitable for a steel company's reception and also for a personal server. One brand colour set as a CSS variable (`--brand`, default a deep teal) so it can be changed later; neutral greys elsewhere. Large touch targets on visitor pages. Success = green, problem = red.

## Pages

### Visitor pages (phone-first, no login)

1. **Check-in — `/`**
   - On load call `autoCheckin()`. If `checked_in` or `already`, go straight to the Checked-in page.
   - Otherwise show the form: name, company or institution, phone number (`type="tel"`), who you are visiting (dropdown of `hosts` showing "Name — Department", plus "Other", which reveals a text field), purpose (dropdown of `purposes`), number of people (stepper, default 1).
   - Use `autocomplete` attributes (`name`, `organization`, `tel`) so the phone offers its saved details.
   - A checkbox "Remember me on this phone" (ticked by default) and one line under it: "We store your name, company, phone and visits for 90 days for the visitor log."
   - A link "Been here before?" opens a small panel asking for phone and name; on `found: true` the form fills in from `prefill`; on `found: false` show "We couldn't find you — please fill in the form."
   - Show field errors from `ApiError.fields` under each field.
2. **Checked in — shown after a check-in (can be the same route with state)**
   - Big green tick, "Checked in" (or "Welcome back, Budi" for a returning visitor), name, who they are visiting, purpose and time.
   - "Change this visit" (only until `editableUntil`) opens the host/purpose/people fields and calls `updateMyVisit`.
   - "Not you?" calls `forget()` and returns to an empty form.
3. **Invitation — `/i/:code`**
   - What an invited guest sees on their own phone: the card image from `card.png`, name, date or date range, host, purpose, status, and "Show this code at the entrance". Status `cancelled` or `expired` shows a clear notice instead.

### Staff login — `/staff/login`

Username and password; error messages for `bad_credentials` and `locked` (show the time it unlocks). After login, operators go to `/staff/scan`, admins to `/admin`. A top bar on all staff pages: site name, the user's name and role, ID | EN, Log out.

### Operator pages (desktop or tablet at the entrance)

4. **Scan — `/staff/scan`**
   - A large input that always has focus (re-focus it after every action and every few seconds), because a USB barcode scanner types the code and presses Enter.
   - After each scan, a big result panel for 5 seconds: green with the guest's name, company, host and "Checked in"; or red with the reason in words (`not_found`, `not_yet_valid`, `expired`, `cancelled`, `already_today`).
   - A "Use camera" button that is only shown when `window.isSecureContext` is true (leave the camera itself as a placeholder).
5. **Walk-in — `/staff/walk-in`**
   - A search box (name, company or phone) listing returning visitors; picking one shows their details prefilled (editable) with a "Check in" button.
   - "New walk-in" shows the same form as the visitor page, with phone optional.
6. **Today — `/staff/today`** — today's visits, newest first: time, name, company, host, purpose, people, and a small badge for how it was made (Self, Returning, Invited, Operator).

### Admin pages (admins also see the operator pages)

Left sidebar: Dashboard, Visit log, Invitations, Users, Settings, plus Scan, Walk-in, Today.

7. **Dashboard — `/admin`** — three numbers (today, this week, this month) and the 10 latest visits.
8. **Visit log — `/admin/visits`** — search box, date range, type filter, host filter; a paged table; row click opens an edit drawer (edit fields, delete with confirmation); "Export to Excel" button using the current filters.
9. **Invitations — `/admin/invitations`**
   - Table with status badges (waiting, used, expired, cancelled), search and status filter; checkboxes to select several and "Download selected (PDF)".
   - "New invitation" form: name, company, email (optional), phone (optional), host (with Other), purpose, valid from and valid to (default both today), and a checkbox "Send by email" (needs an email).
   - Row actions: Download card (PDF), Resend email, Cancel.
   - When `email_failed` comes back, show "Invitation saved, but the email could not be sent" with the message.
10. **Users — `/admin/users`** — list; add user (name, username, role, password); edit name and role; deactivate/activate; reset password. Show the `last_admin` error clearly.
11. **Settings — `/admin/settings`** — site name, logo URL, retention days (0 = keep forever), duplicate scan window in minutes, "Operators can create invitations" toggle, editable hosts list (name + department, add/remove rows), editable purposes list, SMTP (host, port, secure, user, password with "leave blank to keep", from address) with a "Send test email" button, and "Print poster" opening `/api/admin/poster.pdf`.

## Behaviour notes

- Every page handles loading (skeleton or spinner), empty lists ("No visits yet today") and errors (a red banner with the message and a Retry button).
- On a 401 from any staff call, go to `/staff/login`.
- Visitor pages must work well on a 360 px wide Android phone and stay light: no large images, no animation libraries.
- Use semantic HTML and labels on every input, so it works with screen readers.

## API contract

Follow this exactly — names, paths, fields and error codes:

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
