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
for p in style.css js/app.js js/scene.js img/network-dashboard.webp img/delivery-dashboard.webp img/homelab-dashboard.webp favicon.svg img/og.jpg; do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:18080/$p)" = 200 ] || { echo "bad $p"; exit 1; }
done
ct=$(curl -s -o /dev/null -w '%{content_type}' http://127.0.0.1:18080/js/scene.js)
echo "$ct" | grep -q javascript || { echo "js/scene.js served as $ct"; exit 1; }
echo "$h" | grep -i '^content-security-policy:' | grep -q "script-src 'self'" || { echo "csp without script-src 'self'"; exit 1; }
hz=$(curl -si http://127.0.0.1:18080/healthz)
echo "$hz" | grep -ci "^content-type:" | grep -qx 1 || { echo "healthz content-type not exactly once"; exit 1; }
echo "$hz" | grep -qi "^x-content-type-options:" || { echo "healthz lost security headers"; exit 1; }
[ "$(docker exec $name id -u)" != 0 ] || { echo "runs as root"; exit 1; }
echo "smoke ok"
