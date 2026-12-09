#!/usr/bin/env bash
# Run on the Coolify host by a systemd timer: when :latest in GHCR changes, point the app at the matching sha tag and deploy.
set -euo pipefail
APP="${APP_UUID:?}"; API="${COOLIFY_API:-http://localhost:8000/api/v1}"; REPO=panmanzee/portfolio
TOKEN="$(cat "${TOKEN_FILE:-/root/.coolify_portfolio_token}")"
STATE="${STATE_FILE:-/var/lib/portfolio-watch/digest}"
mkdir -p "$(dirname "$STATE")"
acc="application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.v2+json"
gt=$(curl -fs "https://ghcr.io/token?scope=repository:$REPO:pull" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
dig() { curl -fsI -H "Authorization: Bearer $gt" -H "Accept: $acc" "https://ghcr.io/v2/$REPO/manifests/$1" | tr -d '\r' | awk -F': ' 'tolower($1)=="docker-content-digest"{print $2}'; }
new=$(dig latest); [ -n "$new" ] || { echo "no digest for latest"; exit 1; }
[ "$new" = "$(cat "$STATE" 2>/dev/null || true)" ] && exit 0
tag=latest
for t in $(curl -fs -H "Authorization: Bearer $gt" "https://ghcr.io/v2/$REPO/tags/list" | python3 -c 'import sys,json;print(" ".join(t for t in json.load(sys.stdin)["tags"] if t.startswith("sha-")))'); do
  [ "$(dig "$t")" = "$new" ] && { tag=$t; break; }
done
echo "deploying $tag ($new)"
curl -fs -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" "$API/applications/$APP" -d "{\"docker_registry_image_tag\":\"$tag\"}" >/dev/null
curl -fs -X POST -H "Authorization: Bearer $TOKEN" "$API/deploy?uuid=$APP&force=false" >/dev/null
echo "$new" > "$STATE"
