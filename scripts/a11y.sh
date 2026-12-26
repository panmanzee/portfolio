#!/usr/bin/env bash
# axe scan against BASE (default: live site)
cd "$(dirname "$0")/.."
export DOCKER_CONFIG="$(mktemp -d)"
docker run --rm --network host -v "$PWD":/app -w /app -e HOME=/tmp -u "$(id -u):$(id -g)" -e BASE="${BASE:-https://portfolio.pandeploy.dev}" mcr.microsoft.com/playwright:v1.66.0-noble node tests/a11y.mjs
