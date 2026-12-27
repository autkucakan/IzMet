#!/usr/bin/env bash
# Sıfırdan bir Docker kurulumu açar, arayüz testlerini ona karşı çalıştırır ve kurulumu siler.
# Ekran görüntülerini yenilemek için: E2E_SCREENSHOTS=1 scripts/e2e.sh
set -euo pipefail
cd "$(dirname "$0")/.."

export IZMET_PORT="${IZMET_E2E_PORT:-18080}" IZMET_DB_PORT="${IZMET_E2E_DB_PORT:-15434}"
export IZMET_LOGIN_LIMIT=1000 IZMET_DEMO=true IZMET_DB_PASSWORD=izmet-e2e IZMET_JWT_KEY= IZMET_TIMEZONE=Europe/Istanbul
dc() { docker compose -p izmet-e2e "$@"; }
trap 'dc down -v >/dev/null 2>&1' EXIT

dc down -v >/dev/null 2>&1
dc up -d --build
for _ in $(seq 60); do curl -sf "http://127.0.0.1:$IZMET_PORT/api/health" >/dev/null && break; sleep 1; done
curl -sf "http://127.0.0.1:$IZMET_PORT/api/health" >/dev/null || { dc logs app; exit 1; }

cd frontend
npm ci
npx playwright install chromium
E2E_URL="http://127.0.0.1:$IZMET_PORT" npx playwright test "$@"
