#!/usr/bin/env bash
# Run on the Coolify host by a systemd timer: when :latest in GHCR changes, point the app at the matching
# sha-<7> tag and deploy. The matching tag comes from the image label org.opencontainers.image.revision,
# so only that one tag is checked (no tag listing). Falls back to :latest for images built without the label.
set -euo pipefail
APP="${APP_UUID:?}"; API="${COOLIFY_API:-http://localhost:8000/api/v1}"; REPO=panmanzee/portfolio
TOKEN_FILE="${TOKEN_FILE:-${CREDENTIALS_DIRECTORY:+$CREDENTIALS_DIRECTORY/token}}"
: "${TOKEN_FILE:?set TOKEN_FILE or run with a systemd credential named token}"
STATE="${STATE_FILE:-/var/lib/portfolio-watch/digest}"
mkdir -p "$(dirname "$STATE")"
C=(curl -fsS --connect-timeout 5 --max-time 20)
# tokens go in through a curl config on a pipe (printf is a builtin): never in argv, never visible in ps
coolify_auth() { printf 'header = "Authorization: Bearer %s"\n' "$(cat "$TOKEN_FILE")"; }
acc="application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.v2+json,application/vnd.oci.image.manifest.v1+json"
gt=$("${C[@]}" "https://ghcr.io/token?scope=repository:$REPO:pull" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
ghcr_auth() { printf 'header = "Authorization: Bearer %s"\n' "$gt"; }
dig() { "${C[@]}" -I -K <(ghcr_auth) -H "Accept: $acc" "https://ghcr.io/v2/$REPO/manifests/$1" | tr -d '\r' | awk -F': ' 'tolower($1)=="docker-content-digest"{print $2}'; }
new=$(dig latest); [ -n "$new" ] || { echo "no digest for latest"; exit 1; }
[ "$new" = "$(cat "$STATE" 2>/dev/null || true)" ] && exit 0
tag=latest
get_manifest() { "${C[@]}" -K <(ghcr_auth) -H "Accept: $acc" "https://ghcr.io/v2/$REPO/manifests/$1"; }
manifest=$(get_manifest "$new")
# an index (multi-platform or with attestations): follow the linux platform manifest to reach the config
child=$(printf '%s' "$manifest" | python3 -c 'import sys,json;m=json.load(sys.stdin);print(next((x["digest"] for x in m.get("manifests",[]) if x.get("platform",{}).get("os")=="linux"),""))')
[ -z "$child" ] || manifest=$(get_manifest "$child")
cfg=$(printf '%s' "$manifest" | python3 -c 'import sys,json;m=json.load(sys.stdin);print(m.get("config",{}).get("digest",""))')
if [ -n "$cfg" ]; then
  rev=$("${C[@]}" -L -K <(ghcr_auth) "https://ghcr.io/v2/$REPO/blobs/$cfg" | python3 -c 'import sys,json;print((json.load(sys.stdin).get("config",{}).get("Labels") or {}).get("org.opencontainers.image.revision",""))')
  if [[ "$rev" =~ ^[0-9a-f]{40}$ ]] && [ "$(dig "sha-${rev:0:7}")" = "$new" ]; then tag="sha-${rev:0:7}"; fi
fi
echo "deploying $tag ($new)"
"${C[@]}" -X PATCH -K <(coolify_auth) -H "Content-Type: application/json" "$API/applications/$APP" -d "{\"docker_registry_image_tag\":\"$tag\"}" >/dev/null
"${C[@]}" -X POST -K <(coolify_auth) "$API/deploy?uuid=$APP&force=false" >/dev/null
echo "$new" > "$STATE"
