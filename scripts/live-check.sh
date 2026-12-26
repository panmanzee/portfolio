#!/usr/bin/env bash
# Live e2e against the deployed site. Logs to evidence/live-*.txt.
set -o pipefail
cd "$(dirname "$0")/.."
mkdir -p evidence shots
uptime; free -m | head -2
PW=mcr.microsoft.com/playwright:v1.66.0-noble
U="$(id -u):$(id -g)"
export DOCKER_CONFIG="$(mktemp -d)"
BASE="${BASE:-https://portfolio.pandeploy.dev}"
docker run --rm -v "$PWD":/app -w /app -e HOME=/tmp -u "$U" -e BASE="$BASE" $PW node tests/lab.e2e.mjs 2>&1 | tee evidence/live-lab-e2e.txt | tail -25
RC=${PIPESTATUS[0]}
docker run --rm -v "$PWD":/app -w /app -e HOME=/tmp -u "$U" -e BASE="$BASE" $PW node tests/e2e.mjs 2>&1 | tee evidence/live-site-e2e.txt | tail -8
RC2=${PIPESTATUS[0]}; [ "$RC2" = 0 ] || RC=$RC2
echo "live rc=$RC"
exit $RC
