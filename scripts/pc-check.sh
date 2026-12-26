#!/usr/bin/env bash
# PC check: build in node:22, run the hardened container, run e2e from the playwright image. Logs to evidence/.
set -o pipefail
cd "$(dirname "$0")/.."
mkdir -p evidence shots
uptime; free -m | head -2
NODE=node:22-alpine
PW=mcr.microsoft.com/playwright:v1.66.0-noble
U="$(id -u):$(id -g)"
# Public images only: an empty docker config skips the Windows credential helper that WSL cannot run.
export DOCKER_CONFIG="$(mktemp -d)"
echo "== build (npm ci + astro check + astro build in $NODE)"
docker run --rm -v "$PWD":/app -w /app -e HOME=/tmp -u "$U" $NODE sh -c 'npm ci --no-audit --no-fund >/tmp/ci.log 2>&1 || { tail -20 /tmp/ci.log; exit 1; }; npm run build' 2>&1 | tee evidence/build.txt | tail -15
[ "${PIPESTATUS[0]}" = 0 ] || { echo BUILD FAILED; exit 1; }
echo "== container"
{
docker build -q -t portfolio-next:check . || exit 1
docker rm -f portfolio-next-check >/dev/null 2>&1
docker run -d --name portfolio-next-check --read-only --cap-drop=ALL --security-opt no-new-privileges --tmpfs /tmp -p 127.0.0.1:18091:8080 portfolio-next:check
sleep 3
docker ps --filter name=portfolio-next-check --format '{{.Status}}'
docker inspect -f 'user={{.Config.User}} readonly={{.HostConfig.ReadonlyRootfs}} capdrop={{.HostConfig.CapDrop}}' portfolio-next-check
for p in / /lab/ /cli/ /projects/ /projects/homelab/ /healthz /nope; do curl -so /dev/null -w "$p %{http_code}\n" "http://127.0.0.1:18091$p"; done
curl -sI http://127.0.0.1:18091/lab/ | tr -d '\r' | grep -iE '^(HTTP|content-security|x-content|cache-control)'
} 2>&1 | tee evidence/container.txt
echo "== e2e (lab + cli) against container"
docker run --rm --network host -v "$PWD":/app -w /app -e HOME=/tmp -u "$U" -e BASE=http://127.0.0.1:18091 $PW node tests/lab.e2e.mjs 2>&1 | tee evidence/lab-e2e.txt | tail -25
RC=${PIPESTATUS[0]}
echo "== e2e (existing pages) against container"
docker run --rm --network host -v "$PWD":/app -w /app -e HOME=/tmp -u "$U" -e BASE=http://127.0.0.1:18091 $PW node tests/e2e.mjs 2>&1 | tee evidence/site-e2e.txt | tail -25
RC2=${PIPESTATUS[0]}; [ "$RC2" = 0 ] || RC=$RC2
echo "== a11y (axe) + 404 page against container"
docker run --rm --network host -v "$PWD":/app -w /app -e HOME=/tmp -u "$U" -e BASE=http://127.0.0.1:18091 $PW node tests/a11y.mjs 2>&1 | tee evidence/a11y.txt | tail -20
RC3=${PIPESTATUS[0]}; [ "$RC3" = 0 ] || RC=$RC3
docker logs portfolio-next-check 2>&1 | grep -ciE 'emerg|crit|error' | sed 's/^/nginx error lines: /' | tee -a evidence/container.txt
docker rm -f portfolio-next-check >/dev/null
if [ "$RC" = 0 ]; then
  TAG="r$(date +%m%d%H%M)"; mkdir -p deploy-out
  docker tag portfolio-next:check portfolio-next:$TAG
  docker save portfolio-next:$TAG | gzip > deploy-out/portfolio-next.tar.gz && echo "$TAG" > deploy-out/tag
  echo "saved portfolio-next:$TAG $(du -h deploy-out/portfolio-next.tar.gz | cut -f1)"
fi
exit $RC
