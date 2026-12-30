#!/usr/bin/env bash
# Prueba corta del backend en modo producción: smoke.sh URL CLAVE
set -euo pipefail
url=$1 key=$2
curl -fsS --retry 30 --retry-delay 1 --retry-all-errors "$url/health" >/dev/null

birth='{"name":"Smoke","birth_date":"1990-05-15","birth_time":"14:30","latitude":-33.4489,"longitude":-70.6693,"timezone_offset":-4,"tz_name":"America/Santiago"}'
council='{"birth_date":"1990-05-15","birth_time":"14:30","longitude":-70.6693,"timezone_offset":-4,"tz_name":"America/Santiago","start_date":"2027-01-01","end_date":"2027-07-01"}'
post() { curl -s -o /tmp/smoke.json -w '%{http_code}' -X POST "$url$1" -H 'Content-Type: application/json' -H "X-Astro-Proxy-Key: $3" -d "$2"; }

[ "$(post /api/chart "$birth" otra)" = 403 ] || { echo "aceptó una clave errada"; exit 1; }
[ "$(post /api/chart "$birth" "$key")" = 200 ] && grep -q '"Quirón"' /tmp/smoke.json || { echo "falló la carta"; exit 1; }
[ "$(post /api/council "$council" "$key")" = 200 ] && grep -q '"day_master"' /tmp/smoke.json || { echo "falló el consejo"; exit 1; }
history='{"natal_planets":[{"name":"Sol","longitude":54.5}],"start_date":"2024-01-01","end_date":"2024-12-31"}'
[ "$(post /api/history "$history" "$key")" = 200 ] && grep -q '"personal"' /tmp/smoke.json || { echo "falló el historial"; exit 1; }
echo "backend ok"
