#!/usr/bin/env bash
set -euo pipefail
APP=/opt/apps/thegirlsclubtampa
CONF=/etc/nginx/sites-available/thegirlsclubtampa.com
ENV=/etc/girlsclub/registration.env
UNIT=/etc/systemd/system/thegirlsclubtampa.service
cd "$APP"
[[ $(id -u) == 0 ]] || { echo 'Run as root'; exit 1; }
[[ -f "$CONF" && -f registration/server.mjs ]]
nginx -t
if ss -H -ltn 'sport = :3600' | grep -q . && ! systemctl is-active --quiet thegirlsclubtampa.service; then echo 'Port 3600 occupied; stopping'; exit 1; fi
if ! id girlsclub >/dev/null 2>&1; then useradd --system --user-group --create-home --home-dir /var/lib/girlsclub --shell /usr/sbin/nologin girlsclub; fi
install -d -m 700 /etc/girlsclub
if [[ ! -f "$ENV" ]]; then
  [[ -z $(runuser -u postgres -- psql -Atc "SELECT rolname FROM pg_roles WHERE rolname='girlsclub'") ]] || { echo 'Existing database role; inspect before continuing'; exit 1; }
  [[ -z $(runuser -u postgres -- psql -Atc "SELECT datname FROM pg_database WHERE datname='girlsclub'") ]] || { echo 'Existing database; inspect before continuing'; exit 1; }
  pw=$(openssl rand -hex 32)
  (umask 077; printf 'DATABASE_URL=postgresql://girlsclub:%s@127.0.0.1:5432/girlsclub\n' "$pw" > "$ENV")
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE girlsclub LOGIN PASSWORD '$pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE DATABASE girlsclub OWNER girlsclub;
REVOKE ALL ON DATABASE girlsclub FROM PUBLIC;
SQL
  unset pw
fi
if ! grep -q "^GC_OTP_SECRET=" "$ENV"; then
  (umask 077; printf "\nGC_OTP_SECRET=%s\n" "$(openssl rand -hex 32)" >> "$ENV")
fi
chmod 600 "$ENV"
set -a
source "$ENV"
set +a
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f registration/schema.sql
unset DATABASE_URL
cd "$APP/registration"
npm install --omit=dev --no-audit --no-fund --ignore-scripts
npm test
NODE=/opt/runtime/girlsclub/bin/node
if [[ ! -x "$NODE" ]]; then
  install -d -m 755 "$(dirname "$NODE")"
  install -m 755 "$(readlink -f "$(command -v node)")" "$NODE"
fi
runuser -u girlsclub -- "$NODE" --version
runuser -u girlsclub -- test -r "$APP/registration/server.mjs"
if [[ -f "$UNIT" ]] && ! grep -q 'Girls Club registration service' "$UNIT"; then echo 'Unrecognized service exists; stopping'; exit 1; fi
cat > "$UNIT" <<EOF
[Unit]
Description=Girls Club registration service
After=network.target postgresql.service
[Service]
Type=simple
User=girlsclub
Group=girlsclub
WorkingDirectory=$APP/registration
EnvironmentFile=$ENV
ExecStart=$NODE $APP/registration/server.mjs
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
UMask=0077
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now thegirlsclubtampa.service
systemctl restart thegirlsclubtampa.service
for i in {1..15}; do curl -fsS http://127.0.0.1:3600/health && break; sleep 1; done
curl -fsS http://127.0.0.1:3600/health >/dev/null
backup="$CONF.backup-registration-$(date +%Y%m%d-%H%M%S)"
cp -a "$CONF" "$backup"
python3 - "$CONF" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
# Upgrade the existing exact-match upload route as well as fresh installs.
s=s.replace('location = /api/member/photo { client_max_body_size 5m;', 'location = /api/member/photo { client_max_body_size 12m;')
if '# girlsclub photo route' not in s:
    target='location / {'
    if s.count(target)!=1:sys.exit('Unexpected Nginx configuration; inspect manually')
    s=s.replace(target,'''# girlsclub photo route
    location = /api/member/photo { client_max_body_size 12m; proxy_read_timeout 60s; proxy_pass http://127.0.0.1:3600; proxy_set_header X-Real-IP $remote_addr; access_log off; }
    '''+target,1)
if '# girlsclub member routes' not in s:
    target='location / {'
    if s.count(target)!=1:sys.exit('Unexpected Nginx configuration; inspect manually')
    s=s.replace(target,'''# girlsclub member routes
    location = /community { proxy_pass http://127.0.0.1:3600; proxy_set_header X-Real-IP $remote_addr; access_log off; }
    location = /community/ { return 308 /community; }
    location ^~ /api/member/ { client_max_body_size 4k; proxy_read_timeout 90s; proxy_pass http://127.0.0.1:3600; proxy_set_header X-Real-IP $remote_addr; access_log off; }
    '''+target,1)
if '# girlsclub login route' not in s:
    target='location / {'
    if s.count(target)!=1:sys.exit('Unexpected Nginx configuration; inspect manually')
    s=s.replace(target,'''# girlsclub login route
    location = /iniciar-sesion { proxy_pass http://127.0.0.1:3600; proxy_set_header X-Real-IP $remote_addr; access_log off; }
    location = /iniciar-sesion/ { return 308 /iniciar-sesion; }
    '''+target,1)
if '# girlsclub admin routes' not in s:
    target='location / {'
    if s.count(target)!=1:sys.exit('Unexpected Nginx configuration; inspect manually')
    s=s.replace(target,'''# girlsclub admin routes
    location = /admin { proxy_pass http://127.0.0.1:3600; proxy_set_header X-Real-IP $remote_addr; access_log off; }
    location = /admin/ { return 308 /admin; }
    location ^~ /api/admin/ { client_max_body_size 4k; proxy_pass http://127.0.0.1:3600; proxy_set_header X-Real-IP $remote_addr; access_log off; }
    '''+target,1)
if '# girlsclub public event routes' not in s:
    target='location / {'
    if s.count(target)!=1:sys.exit('Unexpected Nginx configuration; inspect manually')
    s=s.replace(target,'''# girlsclub public event routes
    location ^~ /events/ { proxy_pass http://127.0.0.1:3600; access_log off; }
    location = /api/admin/event-cover { client_max_body_size 12m; proxy_read_timeout 60s; proxy_pass http://127.0.0.1:3600; access_log off; }
    '''+target,1)
if '# girlsclub registration routes' in s:
    p.write_text(s);print('Registration routes already present');sys.exit(0)
target='location / {'
if s.count(target)!=1:sys.exit('Unexpected Nginx configuration; inspect manually')
if 'location = /join' in s or 'location = /api/members/register' in s:sys.exit('Existing registration route; inspect manually')
block='''# girlsclub registration routes
    location = /join {
        proxy_pass http://127.0.0.1:3600;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        access_log off;
    }
    location = /join/ {
        return 308 /join;
    }
    location = /api/members/register {
        client_max_body_size 8k;
        proxy_pass http://127.0.0.1:3600;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        access_log off;
    }
    '''
p.write_text(s.replace(target,block+target,1))
PY
if ! nginx -t; then cp -a "$backup" "$CONF"; exit 1; fi
systemctl reload nginx
curl -fsS https://thegirlsclubtampa.com/join >/dev/null
echo 'Registration page reachable. Test a submission before distributing.'
