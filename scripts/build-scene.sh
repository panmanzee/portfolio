#!/usr/bin/env bash
# Bundle the 3D scene (src/scene) with the vendored three.js into site/js/scene.js.
set -euo pipefail
cd "$(dirname "$0")/.."
npx -y esbuild@0.25 src/scene/main.js --bundle --minify --format=esm --target=es2020 \
  --alias:three=./vendor/three/three.module.js \
  --legal-comments=eof \
  --outfile=site/js/scene.js
