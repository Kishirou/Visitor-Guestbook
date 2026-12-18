#!/usr/bin/env bash
# Visitor Guestbook — native install / upgrade for Ubuntu (no Docker).
# Run from the unpacked project folder:  sudo ./deploy/native/install.sh
# Re-running upgrades the app in place and keeps /etc/guestbook.env.
set -euo pipefail

APP_DIR=/opt/guestbook
ENV_FILE=/etc/guestbook.env
SRC_DIR="$(cd "$(dirname "$0")/../.." && pwd)"

[[ $EUID -eq 0 ]] || { echo "Please run with sudo."; exit 1; }
command -v node >/dev/null || { echo "Node.js 22 is not installed. See README (NodeSource)."; exit 1; }
[[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ]] || { echo "Node.js 22 or newer is needed (found $(node -v))."; exit 1; }
[[ -f "$SRC_DIR/server/public/index.html" ]] || { echo "server/public is missing: build the frontend first (in the project folder: npm ci && npm run build)."; exit 1; }

id guestbook >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin guestbook

echo "Copying files to $APP_DIR ..."
mkdir -p "$APP_DIR/data"
rm -rf "$APP_DIR/server.new"
cp -r "$SRC_DIR/server" "$APP_DIR/server.new"
rm -rf "$APP_DIR/server.new/node_modules" "$APP_DIR/server.new/tests"
(cd "$APP_DIR/server.new" && npm ci --omit=dev --no-audit --no-fund)
rm -rf "$APP_DIR/server.old"; [[ -d "$APP_DIR/server" ]] && mv "$APP_DIR/server" "$APP_DIR/server.old"
mv "$APP_DIR/server.new" "$APP_DIR/server"
chown -R guestbook:guestbook "$APP_DIR"

if [[ ! -f "$ENV_FILE" ]]; then
  echo; echo "First install: a few questions for $ENV_FILE"
  read -rp "Address people will open (e.g. http://192.168.1.10:8080): " PUBLIC_URL
  read -rp "Port [8080]: " PORT; PORT=${PORT:-8080}
  read -rp "MySQL host [127.0.0.1]: " DB_HOST; DB_HOST=${DB_HOST:-127.0.0.1}
  read -rp "MySQL database [guestbook]: " DB_NAME; DB_NAME=${DB_NAME:-guestbook}
  read -rp "MySQL user [guestbook]: " DB_USER; DB_USER=${DB_USER:-guestbook}
  read -rsp "MySQL password for $DB_USER: " DB_PASSWORD; echo
  umask 077
  cat > "$ENV_FILE" <<ENV
PORT=$PORT
PUBLIC_URL=$PUBLIC_URL
APP_SECRET=$(head -c 36 /dev/urandom | base64 | tr -d '\n/+=')
APP_TZ=Asia/Jakarta
DB_HOST=$DB_HOST
DB_PORT=3306
DB_USER=$DB_USER
DB_PASSWORD=$DB_PASSWORD
DB_NAME=$DB_NAME
DB_SSL=on
ENV
  chmod 600 "$ENV_FILE"
  read -rp "Create the MySQL database and user now (needs sudo mysql)? [y/N]: " MK
  if [[ "${MK,,}" == y ]]; then
    mysql <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL
  fi
else
  echo "Keeping existing $ENV_FILE"
fi

echo "Updating the database ..."
(cd "$APP_DIR/server" && set -a && . "$ENV_FILE" && set +a && sudo -E -u guestbook node scripts/migrate.js)

install -m 644 "$SRC_DIR/deploy/native/guestbook.service" /etc/systemd/system/guestbook.service
systemctl daemon-reload
systemctl enable --now guestbook
systemctl restart guestbook
sleep 2
systemctl is-active --quiet guestbook && echo "Guestbook is running." || { echo "The service did not start. See: journalctl -u guestbook -n 50"; exit 1; }
. "$ENV_FILE"
ADMINS=$(cd "$APP_DIR/server" && set -a && . "$ENV_FILE" && set +a && node -e "
import('./src/config.js').then(async ({loadConfig}) => { const {createPool} = await import('./src/db.js');
const p = createPool(loadConfig().db); const [[r]] = await p.query(\"SELECT COUNT(*) c FROM users WHERE role='admin'\"); console.log(r.c); await p.end(); })")
if [[ "$ADMINS" == "0" ]]; then
  echo; echo "No admin account yet. Creating one now."
  read -rp "Admin username [admin]: " AU; AU=${AU:-admin}
  (cd "$APP_DIR/server" && set -a && . "$ENV_FILE" && set +a && node scripts/create-admin.js --username "$AU" --name "Administrator")
fi
. "$ENV_FILE"
echo
echo "Open: $PUBLIC_URL   (staff login: $PUBLIC_URL/staff/login)"
