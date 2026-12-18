# Visitor Guestbook

Visitors scan a QR code at the entrance and are logged; returning visitors are checked in instantly; invited guests get a QR card by email or on paper that the operator scans; operators enter walk-ins by hand; admins see the log, export it to Excel and manage invitations, users and settings.

- The project root is the React frontend (Vite + Tailwind; first made in Google AI Studio, then restyled to the approved design). `npm run build` writes it into `server/public/`.
- `server/` — Node.js API (Express + MySQL). Tests: `cd server && npm test` (needs a `guestbook_test` database, see below).
- `e2e/` — browser tests (Playwright) that drive the real app.
- `docs/api-contract.md` — the agreement between the two halves.
- `deploy/` — Docker (home server) and native systemd (company) installs.

## 1. MySQL (both installs)

```sql
CREATE DATABASE guestbook CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'guestbook'@'localhost' IDENTIFIED BY 'a-long-password';
GRANT ALL PRIVILEGES ON guestbook.* TO 'guestbook'@'localhost';
-- Docker on the same host connects from the Docker network, so also:
CREATE USER 'guestbook'@'172.%' IDENTIFIED BY 'a-long-password';
GRANT ALL PRIVILEGES ON guestbook.* TO 'guestbook'@'172.%';
FLUSH PRIVILEGES;
```

For Docker, MySQL must listen on the Docker bridge too (`bind-address = 127.0.0.1,172.17.0.1`), the same change made for DbGate. The app connects with TLS by default (`DB_SSL=on`), which MySQL 8 logins need.

## 2a. Home server (Portainer + Nginx Proxy Manager)

1. Put the project in a Git repo (e.g. your Gitea) or on the server.
2. Portainer → Stacks → Add stack → Repository, compose path `deploy/docker/compose.yml`.
3. Environment variables: `PUBLIC_URL=https://guest.yourname.duckdns.org`, `APP_SECRET=` (run `openssl rand -base64 36`), `DB_PASSWORD=`. Leave the rest as default.
4. Deploy. The database tables are created on first start.
5. Nginx Proxy Manager → new proxy host: your domain → `guestbook` port `8080`, SSL with your DuckDNS certificate. **No Access List** on this host — visitors' phones must reach it. Only the staff pages need a login.
6. Create the first admin: Portainer → container `guestbook` → Console → `/bin/sh` →
   `node scripts/create-admin.js --username admin --name "Admin"`

## 2b. Company server (no Docker, plain HTTP)

1. Install Node.js 22: `curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs`
2. Build the frontend once, in the project folder: `npm ci && npm run build`
3. `sudo ./deploy/native/install.sh` — asks for the address, MySQL details and the first admin; installs to `/opt/guestbook` and starts the `guestbook` service.
4. Upgrading: unpack the new version and run the same command; settings in `/etc/guestbook.env` are kept.
5. Logs: `journalctl -u guestbook -f`

The phone camera can't scan on plain HTTP, so use a USB or handheld QR scanner on the operator screen (it types the code and presses Enter).

## 3. After installing

- Admin → Settings: site name, hosts list, purposes, email (SMTP — same details as SignFlow), retention (default 90 days).
- Send a test email from Settings.
- Print the poster (Settings → Print poster) and put it at the entrance.

## Email layout

`server/src/mail/templates/invitation.html` has marked HEADER and FOOTER parts. Paste SignFlow's email header/footer markup there to match SignFlow; keep the `{{placeholders}}` and inline styles. For testing without real email, run Mailpit and point SMTP at it (`host` = mailpit, port 1025, no user).

## Backups

`mysqldump --single-transaction guestbook > guestbook-$(date +%F).sql` — and keep a copy of `APP_SECRET` (`/etc/guestbook.env` or the stack variables): without it, saved SMTP passwords and invitation QR codes can't be read back.

## Development

```bash
cd server && cp .env.example .env   # fill in APP_SECRET and DB_PASSWORD
npm ci && npm run migrate && npm run create-admin && npm start     # API on :8080
cd .. && npm ci && npm run dev                                     # frontend on :3000, forwards /api to :8080
```

`VITE_USE_MOCK=true npm run dev` runs the frontend on made-up data, without the server.

Tests:

- Server: `cd server && npm test` — uses the `guestbook_test` database (`CREATE DATABASE guestbook_test` and grant the same user), configured in `server/vitest.config.js`.
- Frontend helpers: `npm test`.
- Whole app in a browser: build (`npm run build`), start the server, then `npx playwright install chromium` once and `E2E_ADMIN_PASSWORD=... npm run e2e`. They add test visits and invitations to the database in `server/.env`, so point it at a test database, not the real one.
