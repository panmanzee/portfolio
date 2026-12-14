#!/usr/bin/env bash
# smoke test of the built image: serves the page, headers present, non-root, read-only fs
set -euo pipefail
img="$1"
name=portfolio-smoke
docker rm -f $name >/dev/null 2>&1 || true
docker run -d --name $name --read-only --tmpfs /tmp --cap-drop=ALL --security-opt no-new-privileges -p 18080:8080 "$img" >/dev/null
trap 'docker rm -f $name >/dev/null 2>&1 || true' EXIT
for i in $(seq 1 20); do curl -fs http://127.0.0.1:18080/healthz >/dev/null && break; sleep 1; done
h=$(curl -si http://127.0.0.1:18080/)
echo "$h" | head -1 | grep -q 200
for k in content-security-policy x-content-type-options x-frame-options referrer-policy strict-transport-security; do
  echo "$h" | grep -qi "^$k:" || { echo "missing header $k"; exit 1; }
done
echo "$h" | grep -q 'Pongpanot Sribenjaluk'
for p in projects/ projects/company-network/ projects/homelab/ projects/delivery-platform/ \
  img/network-dashboard.webp img/delivery-dashboard.webp img/homelab-dashboard.webp favicon.svg img/og.jpg; do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:18080/$p)" = 200 ] || { echo "bad $p"; exit 1; }
done
r=$(curl -si http://127.0.0.1:18080/projects)
echo "$r" | head -1 | grep -qE '^HTTP/[0-9.]+ 30[1278]([[:space:]]|$)' || { echo "expected redirect for /projects"; exit 1; }
loc=$(echo "$r" | grep -i '^location:' | tr -d '\r' || true)
[ -n "$loc" ] || { echo "missing Location header for /projects"; exit 1; }
if echo "$loc" | grep -q ':8080'; then echo "redirect leaked :8080: $loc"; exit 1; fi
hz=$(curl -si http://127.0.0.1:18080/healthz)
echo "$hz" | grep -ci "^content-type:" | grep -qx 1 || { echo "healthz content-type not exactly once"; exit 1; }
echo "$hz" | grep -qi "^x-content-type-options:" || { echo "healthz lost security headers"; exit 1; }
[ "$(docker exec $name id -u)" != 0 ] || { echo "runs as root"; exit 1; }
echo "smoke ok"
