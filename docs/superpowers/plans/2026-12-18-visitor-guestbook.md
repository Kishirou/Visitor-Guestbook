# Visitor Guestbook Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A QR-code visitor guestbook (self check-in, instant returning check-in, invitations scanned by an operator, operator walk-in entry, admin log) that runs on Fatih's home server and can be installed at PT USC.

**Architecture:** A Node.js + Express API (`server/`) on MySQL, tested with Vitest and supertest against a real test database. The React frontend (`web/`) is generated in Google AI Studio from `docs/ai-studio-prompt.md` with a mock API layer, then switched to the real API in Task 14; its build is served by the same Node process. `docs/api-contract.md` is the single agreement between the two.

**Tech Stack:** Node.js 22 LTS (JavaScript, ES modules), Express 5, mysql2/promise, bcryptjs, nodemailer, qrcode, @napi-rs/canvas, pdfkit, exceljs, express-rate-limit, helmet, cookie-parser, zod; Vitest + supertest; React + TypeScript + Tailwind (Vite) from AI Studio; Playwright for end-to-end.

**Spec:** Claude Doc "Visitor guestbook design" — https://claude.ai/artifact/1YfLa2Uua99vNTNFmKgn78 . API contract: `docs/api-contract.md`.

## Global Constraints

- Stack matches SignFlow: React + Tailwind frontend, Node.js backend, MySQL. No Docker requirement at the company: it must run natively under systemd over plain HTTP.
- Own database `guestbook` and own MySQL user; test database `guestbook_test`.
- Every endpoint, field name and error code exactly as in `docs/api-contract.md`.
- Visitor pages and staff pages in Indonesian (default) and English.
- Times stored in UTC; "today", "this week" (Monday start) and "this month" computed in `APP_TZ`, default `Asia/Jakarta`.
- Retention default 90 days, `0` = keep forever. Duplicate-scan window default 10 minutes. Visitor "Change this visit" window 15 minutes.
- Purposes default: Meeting, Delivery, Interview, Contractor, Other.
- Staff passwords: bcryptjs, cost 12; 5 wrong tries lock the account for 15 minutes; session idle timeout 8 hours.
- Remembered-phone cookie `gb_device`: 32 random bytes, base64url, HttpOnly, SameSite=Lax, 365 days, `Secure` when `PUBLIC_URL` starts with `https://`. Only `sha256(token)` is stored.
- Invitation codes: 24 random bytes, base64url (192 bits). Looked up by `sha256(code)`; also stored AES-256-GCM-encrypted with a key derived from `APP_SECRET`, so cards can be re-drawn and emails re-sent. The QR encodes `${PUBLIC_URL}/i/${code}`.
- Staff changes require header `X-Requested-With: guestbook`; session cookie `gb_session` is HttpOnly, SameSite=Strict.
- All SQL uses placeholders. All request bodies validated with zod on the server.
- Rate limits per IP, per 10 minutes: check-in 20, lookup 10, login 20.
- Phone normalisation (Indonesia): strip everything but digits and a leading `+`; `+62…` → `62…`; `0…` → `62…`; `8…` → `628…`; valid when 10–15 digits after normalising.
- Field limits: name 2–100 chars, company 0–150, host 1–100, purpose 1–50, people 1–50, email ≤ 254.
- Configuration only through `.env` (see Task 1); secrets never in code or in the repo.
- Reusable modules for the future events app are self-contained folders: `server/src/cards/`, `server/src/invitations/codes.js`, `server/src/mail/`, and the frontend scan input.

## Review Focus

1. **Double-tap on Submit / two quick scans:** the second request inside the duplicate window returns the same visit with `status: "already"`, not a second row. (Task 5, Task 8)
2. **Midnight in Jakarta:** an invitation scanned at 00:30 WIB counts as the new day; a visit at 23:50 WIB on 17 Dec is not "today" on 18 Dec. (Task 2, Task 8)
3. **Shared phone (spouses, a company phone):** a self check-in whose phone matches a visitor with a different name creates a new visitor instead of logging as the other person; lookup only fills in when both phone and first name match. (Task 5)
4. **Excel formula injection:** a visitor named `=HYPERLINK(...)` exports as text, not a formula. (Task 10)
5. **Host removed from the list later:** old visits keep their host text, filters still find them, and editing such a visit doesn't fail validation. (Task 10)

---

## File structure

```
guestbook/
  docs/api-contract.md, docs/ai-studio-prompt.md
  server/
    package.json, vitest.config.js, .env.example
    migrations/001_init.sql
    scripts/migrate.js, scripts/create-admin.js
    src/
      app.js                 build the Express app (no listen) — used by tests
      index.js               listen + start jobs
      config.js              read and check .env
      db.js                  mysql2 pool, tx helper
      util/phone.js, util/names.js, util/crypto.js, util/time.js, util/device.js
      settings/service.js
      auth/password.js, auth/session.js, auth/middleware.js, auth/routes.js
      visits/service.js, visits/public-routes.js, visits/staff-routes.js, visits/admin-routes.js, visits/export.js
      invitations/codes.js, invitations/service.js, invitations/routes.js
      cards/card.js, cards/poster.js, cards/fonts/  (Inter, OFL)
      mail/mailer.js, mail/templates/invitation.html
      admin/users-routes.js, admin/settings-routes.js, admin/dashboard-routes.js
      jobs/retention.js
      security.js            helmet, rate limits, csrf header check
    tests/ (one file per area, helpers.js resets guestbook_test)
  web/                       AI Studio export (Task 14)
  deploy/
    docker/Dockerfile, docker/compose.yml
    native/install.sh, native/guestbook.service
  README.md
```

---

### Task 1: Server skeleton, config, database and test harness

**Files:**
- Create: `server/package.json`, `server/vitest.config.js`, `server/.env.example`, `server/src/config.js`, `server/src/db.js`, `server/src/app.js`, `server/migrations/001_init.sql`, `server/scripts/migrate.js`, `server/tests/helpers.js`, `server/tests/setup.test.js`

**Interfaces:**
- Produces: `loadConfig(env = process.env) → Config` with `{ port, publicUrl, appSecret, appTz, db: {host, port, user, password, database}, isHttps }`; throws `Error("Missing APP_SECRET")` etc.; `APP_SECRET` must be ≥ 32 chars.
- Produces: `db.js` → `pool`, `query(sql, params) → rows`, `tx(async conn => …)`.
- Produces: `buildApp({ config, pool, mailer? }) → express.Application`; `GET /api/health` → `{ ok: true }`.
- Produces: `tests/helpers.js` → `resetDb()` (drops and re-runs migrations on `guestbook_test`), `makeApp(overrides?)`, `staffAgent(role)` (logged-in supertest agent; filled in by Task 4).

`.env.example` keys: `PORT=8080`, `PUBLIC_URL=http://localhost:8080`, `APP_SECRET=`, `APP_TZ=Asia/Jakarta`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=guestbook`, `DB_PASSWORD=`, `DB_NAME=guestbook`, `TEST_DB_NAME=guestbook_test`.

Migration creates the seven tables from the design: `users`, `visitors`, `devices`, `visits`, `invitations`, `settings` (`k VARCHAR(64) PRIMARY KEY, v JSON`), `audit_log`. Plus a `schema_version` table. `utf8mb4`, InnoDB, `DATETIME(3)` in UTC. Indexes: `visitors(phone)`, `visits(checked_in_at)`, `visits(visitor_id)`, `visits(invitation_id)`, `devices(token_hash)` unique, `invitations(code_hash)` unique. `visits.type ENUM('self','returning','invited','operator')`; `invitations.status ENUM('waiting','cancelled')` (used/expired are derived).

- [ ] **Step 1: Write the failing tests** in `tests/setup.test.js`: `loadConfig({})` throws "Missing APP_SECRET"; `loadConfig` with a 10-char secret throws; after `resetDb()` the `information_schema.tables` of `guestbook_test` holds exactly the 8 tables; `GET /api/health` → 200 `{ ok: true }`.
- [ ] **Step 2: Run** `cd server && npx vitest run tests/setup.test.js` — Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** config, db, app, migration and `scripts/migrate.js` (applies `migrations/*.sql` newer than `schema_version`).
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "server skeleton, config, schema and test harness"`

### Task 2: Utilities — phone, names, crypto, time, device

**Files:**
- Create: `server/src/util/phone.js`, `names.js`, `crypto.js`, `time.js`, `device.js`; Test: `server/tests/util.test.js`

**Interfaces:**
- Produces: `normalizePhone(raw: string) → string | null`
- Produces: `firstNameMatches(typed: string, stored: string) → boolean` — case- and space-insensitive equality of the first word, first word ≥ 3 chars, else full-name equality.
- Produces: `randomToken(bytes) → base64url`, `sha256(s) → hex`, `encrypt(text, secret) → string`, `decrypt(blob, secret) → string`.
- Produces: `dayRange(date: Date, tz) → { start: Date, end: Date }` (UTC instants of that local day), `weekRange`, `monthRange`, `localDate(date, tz) → "YYYY-MM-DD"`.
- Produces: `deviceSummary(userAgent) → string | null` like `"Android · Chrome"`, `"iPhone · Safari"`, `"Windows · Edge"`.

- [ ] **Step 1: Write the failing tests:**
  - `normalizePhone("0812-3456-7890") === "6281234567890"`, `("+62 812 3456 7890") === "6281234567890"`, `("81234567890") === "6281234567890"`, `("12345") === null`.
  - `firstNameMatches("budi", "Budi Santoso") === true`; `("Ani", "Budi Santoso") === false`; `("Al", "Al") === true`.
  - `decrypt(encrypt("abc", S), S) === "abc"`; decrypt with another secret throws.
  - `localDate(new Date("2026-12-17T17:30:00Z"), "Asia/Jakarta") === "2026-12-18"` (00:30 WIB); `dayRange(new Date("2026-12-18T05:00:00Z"), "Asia/Jakarta").start.toISOString() === "2026-12-17T17:00:00.000Z"`.
  - `deviceSummary` for a Pixel Chrome UA → `"Android · Chrome"`.
- [ ] **Step 2: Run** `npx vitest run tests/util.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** the five files (time via `Intl.DateTimeFormat` with `timeZone`, no date library; crypto via `node:crypto` AES-256-GCM with key `sha256(secret + ":invitations")`).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "phone, name, crypto, time and device utilities"`

### Task 3: Settings service and first admin

**Files:**
- Create: `server/src/settings/service.js`, `server/scripts/create-admin.js`, `server/src/auth/password.js`; Test: `server/tests/settings.test.js`

**Interfaces:**
- Produces: `getSettings(pool) → Settings` (contract type, with defaults filled in: siteName "Visitor Guestbook", retentionDays 90, duplicateWindowMinutes 10, operatorsCanInvite false, hosts [], purposes as in Global Constraints); `getSmtpSecret(pool) → { password } | null`; `saveSettings(pool, partial) → Settings` (keeps the old SMTP password when `smtp.password` is absent or empty; stores it encrypted with `encrypt`).
- Produces: `hashPassword(p) → Promise<string>`, `checkPassword(p, hash) → Promise<boolean>`.
- Produces: `node scripts/create-admin.js --username admin --name "Admin"` prompts for a password and inserts an admin; refuses if the username exists.

- [ ] **Step 1: Write the failing tests:** fresh DB → `getSettings` returns the defaults; `saveSettings({ retentionDays: 30 })` then `getSettings().retentionDays === 30`; saving SMTP with password then saving again without it keeps `passwordSet: true`; `getSettings()` never contains the password.
- [ ] **Step 2: Run** `npx vitest run tests/settings.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "settings service and create-admin script"`

### Task 4: Staff login, sessions and roles

**Files:**
- Create: `server/src/auth/session.js`, `server/src/auth/middleware.js`, `server/src/auth/routes.js`, `server/src/security.js` (csrf header check only for now); Modify: `server/src/app.js`, `server/tests/helpers.js`; Test: `server/tests/auth.test.js`

**Interfaces:**
- Produces: session token = base64url(JSON `{ uid, exp }`) + "." + HMAC-SHA256 with `APP_SECRET`; re-issued on every authenticated request with `exp = now + 8h`.
- Produces: `requireUser` (401 `not_logged_in`; also rejects users now inactive), `requireRole("admin")` (403 `forbidden`), `requireCsrf` (403 `csrf`); `req.user = { id, name, username, role }`.
- Produces: the four `/api/auth/*` endpoints of the contract; lockout uses `users.failed_logins` and `users.locked_until`.
- Produces: `staffAgent(role)` in helpers.

- [ ] **Step 1: Write the failing tests:** correct login → 200 + `gb_session` cookie; wrong password ×5 → the 6th attempt with the right password → 423 `locked`; after moving `locked_until` into the past → login works and `failed_logins` resets; `GET /api/auth/me` without cookie → 401; a tampered cookie → 401; a POST without `X-Requested-With` → 403 `csrf`; an operator calling an admin route → 403; a deactivated user's old cookie → 401.
- [ ] **Step 2: Run** `npx vitest run tests/auth.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "staff login, sessions, lockout and roles"`

### Task 5: Visitor self check-in, returning check-in, change, forget, lookup

**Files:**
- Create: `server/src/visits/service.js`, `server/src/visits/public-routes.js`; Modify: `server/src/app.js`; Test: `server/tests/public-checkin.test.js`

**Interfaces:**
- Consumes: Task 2 utilities, `getSettings`.
- Produces: `createVisit(conn, { visitorId, host, purpose, peopleCount, type, enteredBy?, invitationId?, device? }) → Visit`; `findRecentVisit(conn, visitorId, minutes) → Visit | null`; `toVisitDto(row) → Visit`.
- Produces: `findOrCreateVisitor(conn, { name, company, phone }) → visitorId` — reuses a visitor only when the phone matches and `firstNameMatches`; otherwise inserts; always updates company, last host and purpose.
- Produces: the public endpoints of the contract except the invitation ones. `editableUntil = checkedInAt + 15 min`. `gb_device` identifies the phone for PATCH ownership.
- Host validation: when `hostIsOther` is false, `host` must be a name in `settings.hosts`.

- [ ] **Step 1: Write the failing tests:**
  - First check-in with `remember: true` → `status: "checked_in"`, `type: "self"`, `gb_device` set, a `devices` row with `token_hash` and no plain token.
  - `POST /checkin/auto` with that cookie → new visit `type: "returning"` copying the last host and purpose.
  - A second auto check-in within 10 minutes → `status: "already"`, same `visit.id`, still one row.
  - A repeated form submit within 10 minutes (double tap) → `status: "already"`, one row.
  - `POST /checkin/auto` without cookie → `{ status: "unknown" }`.
  - PATCH own visit at +5 min → 200; at +16 min → 409 `edit_window_closed`; PATCH with another phone's cookie → 403 `not_yours`.
  - `/forget` → device row gone; next auto → `unknown`.
  - Lookup: right phone + first name → `found: true` with prefill; right phone + other name → `found: false`.
  - Same phone, different name at check-in → two visitors exist.
  - Name "A" → 400 `invalid` with `fields.name`; missing or 5-digit phone → 400 with `fields.phone`; the visit stores `device` "Android · Chrome" from a Pixel user agent; unknown host without `hostIsOther` → 400.
- [ ] **Step 2: Run** `npx vitest run tests/public-checkin.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "visitor self, returning and lookup check-in"`

### Task 6: Operator walk-in, search and today's list

**Files:**
- Create: `server/src/visits/staff-routes.js`; Modify: `server/src/app.js`; Test: `server/tests/staff-visits.test.js`

**Interfaces:**
- Consumes: `createVisit`, `findOrCreateVisitor`, `dayRange`.
- Produces: `GET /api/staff/visits/today`, `GET /api/staff/visitors/search`, `POST /api/staff/visits` (type `"operator"`, `enteredBy` = staff name, phone optional; with `visitorId` it uses that visitor and updates the edited fields).

- [ ] **Step 1: Write the failing tests:** operator posts a walk-in without phone → visit `type: "operator"`, `enteredBy` = operator's name; search "bud" finds "Budi Santoso" and by phone "0812" finds `62812…`; search with 1 char → `items: []`; today's list excludes a visit at 23:50 WIB yesterday and includes one at 00:10 WIB today; an operator can't reach `/api/admin/visits` (403).
- [ ] **Step 2: Run** `npx vitest run tests/staff-visits.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "operator walk-in, search and today list"`

### Task 7: Invitation card and poster drawing

**Files:**
- Create: `server/src/cards/card.js`, `server/src/cards/poster.js`, `server/src/cards/fonts/Inter-Regular.ttf`, `Inter-SemiBold.ttf`; Test: `server/tests/cards.test.js`

**Interfaces:**
- Produces: `drawCard({ siteName, logoPath?, guestName, company, dateText, host, purpose, qrText, lang }, { widthPx }) → Promise<Buffer PNG>`. Layout (portrait, A5 ratio 148:210): site name and logo at top, "Undangan / Invitation", guest name large, company, date, host, purpose, QR code (≥ 40 % of card width) and two lines of instructions in Indonesian and English. Drawn with @napi-rs/canvas; QR with `qrcode` (error correction M).
- Produces: `cardPdf(cardInput) → Promise<Buffer>` — one A5 page, card drawn at 1748 px wide (300 dpi) and placed full-page with pdfkit.
- Produces: `cardsTwoUpPdf(cardInputs[]) → Promise<Buffer>` — A4 landscape pages, two A5 cards side by side.
- Produces: `posterPdf({ siteName, checkinUrl }) → Promise<Buffer>` — A4 portrait, QR ≥ 120 mm, "Scan untuk check-in / Scan to check in" and three short steps in both languages.
- The drawing (`drawCard`) is separate from the page layout functions, so a custom background can be added later without touching the PDF code.

- [ ] **Step 1: Write the failing tests:** `drawCard(..., { widthPx: 600 })` → PNG whose width is 600 and height 851 (±1); decoding the QR region with `jsqr` returns `qrText`; `cardPdf` → 1 page, page size 419.53 × 595.28 pt; `cardsTwoUpPdf` with 3 inputs → 2 pages of 841.89 × 595.28 pt; `posterPdf` → 1 A4 page; a 100-character guest name doesn't throw and stays inside the card (text width ≤ card width − margins, checked via the measure helper).
- [ ] **Step 2: Run** `npx vitest run tests/cards.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** (long names shrink font down to 60 % then wrap to two lines).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "invitation card and poster rendering"`

### Task 8: Invitations and the operator scan

**Files:**
- Create: `server/src/invitations/codes.js`, `server/src/invitations/service.js`, `server/src/invitations/routes.js`; Modify: `server/src/app.js`; Test: `server/tests/invitations.test.js`

**Interfaces:**
- Consumes: `randomToken`, `sha256`, `encrypt/decrypt`, `localDate`, `createVisit`, `findOrCreateVisitor`, Task 7 card functions.
- Produces: `newCode() → { code, hash, enc }`, `parseScanned(input: string) → code | null` (accepts a bare code or any URL ending in `/i/<code>`, trims whitespace and a trailing newline).
- Produces: `invitationStatus(row, todayLocal, hasVisit) → InvitationStatus` — cancelled > expired (today > validTo) > used (has at least one visit) > waiting.
- Produces: `cardInputFor(invitation, settings, lang) → card input` (date text "18 Des 2026" or "18–20 Des 2026").
- Produces: admin invitation endpoints of the contract except resend/email sending (Task 9 adds sending); public invitation view and card endpoints; `POST /api/staff/scan`.
- Scan rules: not found → `not_found`; cancelled → `cancelled`; today < validFrom → `not_yet_valid`; today > validTo → `expired`; already a visit for this invitation today → `already_today`; else create visitor (phone match + first name, or new) and a visit `type: "invited"`, `enteredBy` = scanning staff.
- Operators get the admin invitation endpoints only when `operatorsCanInvite` is true (403 `forbidden` otherwise).

- [ ] **Step 1: Write the failing tests:** create without email and `sendEmail: false` → 200, DB has `code_hash` and `code_enc` but no plain code column; `sendEmail: true` without email → 400; scan with the full URL → `ok: true`, visit `type: "invited"`; same scan again today → `already_today`; scan of a tomorrow invitation → `not_yet_valid`; cancelled → `cancelled`; a two-day invitation scanned on day 2 (fake clock) → `ok: true`; a random code → `not_found`; list shows `used` after the scan; `GET /api/public/invitations/:code/card.png` → `image/png`; `POST /cards.pdf` with 3 ids → PDF of 2 pages; operator POST to create → 403 until the setting is on.
- [ ] **Step 2: Run** `npx vitest run tests/invitations.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** (inject a `now()` function through `buildApp` so tests can move the clock).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "invitations, cards endpoints and operator scan"`

### Task 9: Email — invitations and test email

**Files:**
- Create: `server/src/mail/mailer.js`, `server/src/mail/templates/invitation.html`; Modify: `server/src/invitations/routes.js`, `server/src/admin/settings-routes.js` (test-email endpoint only); Test: `server/tests/mail.test.js`

**Interfaces:**
- Produces: `createMailer({ getSmtp }) → { send(message) }` using nodemailer; `buildApp` accepts a `mailer` override, tests pass one backed by nodemailer `streamTransport` with `buffer: true`.
- Produces: `invitationEmail({ invitation, settings, code, lang }) → { subject, html, text, attachments }`:
  - `html` from `invitation.html`, a copy of SignFlow's email layout (header, colours, footer — copy the markup from SignFlow's mail template), containing the card as `<img src="cid:card">` (600 px PNG), then one text line with date, host and the link `${PUBLIC_URL}/i/${code}`.
  - `text`: the same details and link, no image.
  - `attachments`: `{ cid: "card", filename: "card.png" }` and `{ filename: "Undangan-<name>.pdf" }` (the A5 PDF).
  - Subject: `Undangan kunjungan / Visit invitation — <siteName>, <date>`.
- Produces: sending on create (`sendEmail: true`) and on `/resend`; sets `email_sent_at`; on SMTP failure returns `502 email_failed` but keeps the invitation.
- Produces: `POST /api/admin/settings/test-email`.

- [ ] **Step 1: Write the failing tests:** creating with `sendEmail: true` sends one message to the guest whose HTML contains `cid:card` and the invitation URL, with two attachments (`image/png` with `cid` "card", `application/pdf`); the text part contains the URL; a mailer that throws → 502 `email_failed` and the invitation exists with `emailSentAt: null`; resend on an invitation without email → 400 `no_email`; test-email sends to the given address.
- [ ] **Step 2: Run** `npx vitest run tests/mail.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "invitation emails with inline card and PDF"`

### Task 10: Admin visit log, edit/delete with audit, Excel export, dashboard

**Files:**
- Create: `server/src/visits/admin-routes.js`, `server/src/visits/export.js`, `server/src/admin/dashboard-routes.js`; Test: `server/tests/admin-visits.test.js`

**Interfaces:**
- Consumes: `toVisitDto`, `dayRange/weekRange/monthRange`.
- Produces: `listVisits(pool, { q, from, to, type, host, page, pageSize }) → { items, total }` — `q` matches name, company or phone (LIKE, escaped `%` and `_`); `from`/`to` are local dates in `APP_TZ`, inclusive; pageSize max 200.
- Produces: `exportVisits(rows) → Promise<Buffer xlsx>`: columns Time (WIB), Name, Company, Phone, Host, Purpose, People, Type, Entered by; any cell text starting with `=`, `+`, `-`, `@` gets a leading `'`.
- Produces: PATCH and DELETE write `audit_log` rows `{ user_id, action: "edit_visit" | "delete_visit", target: "visit:<id>", before, after }`. PATCH does not re-check host against the hosts list.
- Produces: `GET /api/admin/dashboard`.

- [ ] **Step 1: Write the failing tests:** filters by type, by host text no longer in the hosts list, by date range across midnight WIB; `q` with `%` doesn't match everything; export of a visitor named `=HYPERLINK("x")` → the cell value read back with exceljs is the string `'=HYPERLINK("x")`; PATCH writes an audit row with before/after; DELETE removes the visit and writes an audit row; dashboard counts match seeded visits for today/week/month.
- [ ] **Step 2: Run** `npx vitest run tests/admin-visits.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "admin visit log, audit, Excel export and dashboard"`

### Task 11: Admin users and settings

**Files:**
- Create: `server/src/admin/users-routes.js`, `server/src/admin/settings-routes.js` (GET/PUT, poster); Test: `server/tests/admin-users-settings.test.js`

**Interfaces:**
- Consumes: `getSettings`, `saveSettings`, `hashPassword`, `posterPdf`.
- Produces: the users and settings endpoints of the contract; setting changes write `audit_log` `change_setting` (SMTP password never logged); `GET /api/admin/poster.pdf` uses `${PUBLIC_URL}/`.

- [ ] **Step 1: Write the failing tests:** create user → 200; same username again → 409 `username_taken`; demoting or deactivating the only active admin → 400 `last_admin`; a reset password lets that user log in with the new one; PUT settings with `retentionDays: -1` → 400; PUT with hosts and purposes then `GET /api/public/site` returns them; poster → `application/pdf`.
- [ ] **Step 2: Run** `npx vitest run tests/admin-users-settings.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "admin users and settings"`

### Task 12: Retention cleanup job

**Files:**
- Create: `server/src/jobs/retention.js`; Modify: `server/src/index.js`; Test: `server/tests/retention.test.js`

**Interfaces:**
- Produces: `runRetention(pool, { now, retentionDays }) → { visits, visitors, devices, invitations }` (counts deleted). Deletes visits older than `retentionDays`; then visitors with no visits left and their devices; then invitations whose `validTo` is older than `retentionDays` and that have no remaining visits. `retentionDays === 0` deletes nothing. Audit log rows older than the period are deleted too.
- Produces: `startRetentionSchedule(pool, config)` — runs once at start and then every day at 02:00 `APP_TZ`.

- [ ] **Step 1: Write the failing tests:** with 90 days, a 91-day-old visit is deleted and an 89-day-old one kept; the visitor with only old visits is deleted with their device (that cookie then gets `unknown`); a visitor with one recent visit stays; `retentionDays: 0` deletes nothing.
- [ ] **Step 2: Run** `npx vitest run tests/retention.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "daily retention cleanup"`

### Task 13: Rate limits and security headers

**Files:**
- Modify: `server/src/security.js`, `server/src/app.js`; Test: `server/tests/security.test.js`

**Interfaces:**
- Produces: `applySecurity(app, config)` — helmet (CSP allowing self, `data:` images and inline styles from the built frontend), `trust proxy` = 1 (behind NPM), and express-rate-limit with the limits in Global Constraints returning `429 { error: "rate_limited" }`.

- [ ] **Step 1: Write the failing tests:** the 21st check-in from one IP inside 10 minutes → 429 `rate_limited`; the 11th lookup → 429; the 21st login → 429; responses carry `x-content-type-options: nosniff`; with `PUBLIC_URL=https://…` the `gb_device` cookie has `Secure`, with `http://` it doesn't.
- [ ] **Step 2: Run** `npx vitest run tests/security.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run` (whole suite) — Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "rate limits and security headers"`

### Task 14: Frontend from AI Studio, wired to the real API

**Files:**
- Create: `web/` (the AI Studio export), `web/e2e/flows.spec.ts`, `web/playwright.config.ts`; Modify: `web/src/api/config.ts`, `web/vite.config.ts`, `server/src/app.js` (static + SPA fallback)

**Interfaces:**
- Consumes: every endpoint in `docs/api-contract.md`.
- Produces: `npm run build` in `web/` writes to `server/public/`; `buildApp` serves `server/public` and returns `index.html` for any non-`/api` GET.

Before this task, Fatih generates the frontend in AI Studio with `docs/ai-studio-prompt.md` and exports it.

- [ ] **Step 1: Check the export against the contract:** compare `web/src/api/types.ts` with the contract types and every function in `client.ts` with the contract table; fix any path, field or error-code difference in `client.ts` (the contract wins). Run `npx tsc --noEmit` — Expected: no errors.
- [ ] **Step 2: Set `USE_MOCK = false`,** add a Vite dev proxy `/api → http://localhost:8080`, set `build.outDir` to `../server/public`.
- [ ] **Step 3: Write the Playwright tests** in `web/e2e/flows.spec.ts` against a server on `guestbook_test` seeded with one admin, one operator and two hosts:
  - phone context: fill the form → "Checked in"; reload `/` → "Welcome back"; "Not you?" → empty form.
  - admin creates an invitation without email; operator page: type the invitation URL + Enter into the scan box → green panel with the guest's name; same again → red "already today".
  - operator walk-in without phone → appears in Today with the Operator badge.
  - admin visit log shows all three visits; Export button returns a `.xlsx` download.
  - 360 × 740 viewport: the check-in form has no horizontal scroll.
- [ ] **Step 4: Run** `npx playwright test` — Expected: FAIL first on anything the export got wrong; fix the frontend until all PASS.
- [ ] **Step 5: Commit** `git commit -m "frontend wired to the API with end-to-end tests"`

### Task 15: Deployment — home server and company install

**Files:**
- Create: `deploy/docker/Dockerfile`, `deploy/docker/compose.yml`, `deploy/native/install.sh`, `deploy/native/guestbook.service`, `README.md`

**Interfaces:**
- Consumes: `scripts/migrate.js`, `scripts/create-admin.js`, the built `server/public`.
- Produces:
  - Dockerfile: multi-stage — build `web/`, then `node:22-slim` with `server/` production dependencies; runs `node scripts/migrate.js && node src/index.js`; user `node`.
  - compose.yml: one service `guestbook`, `env_file: .env`, network `proxy` (external), `extra_hosts: host.docker.internal:host-gateway` so it reaches the host MySQL, `mem_limit: 384m`, no published ports (NPM proxies to `guestbook:8080`).
  - install.sh (Ubuntu, run with sudo): checks Node 22, creates user `guestbook`, copies to `/opt/guestbook`, `npm ci --omit=dev`, writes `/etc/guestbook.env` from prompts (mode 600) if missing, creates the MySQL database and user if asked, runs migrate, installs and starts `guestbook.service`, prints the URL and the create-admin command. Re-running upgrades in place and keeps the env file.
  - guestbook.service: `EnvironmentFile=/etc/guestbook.env`, `User=guestbook`, `Restart=on-failure`, `NoNewPrivileges=true`, `ProtectSystem=strict`, `ReadWritePaths=/opt/guestbook/data`.
  - README: both installs step by step, the MySQL statements, the NPM proxy host (no Access List on the guestbook host), printing the poster, and backups (`mysqldump guestbook`).

- [ ] **Step 1: Build and run with compose** on the VM: `docker compose -f deploy/docker/compose.yml up -d --build` then `curl -s http://guestbook:8080/api/health` from the NPM container — Expected: `{"ok":true}`.
- [ ] **Step 2: Native install on a fresh Ubuntu VM** (no Docker): `sudo ./deploy/native/install.sh` — Expected: `systemctl is-active guestbook` → `active`; `curl -s localhost:8080/api/health` → `{"ok":true}`.
- [ ] **Step 3: Re-run install.sh** — Expected: completes, service active, `/etc/guestbook.env` unchanged (same checksum).
- [ ] **Step 4: Commit** `git commit -m "docker and native installs, README"`
