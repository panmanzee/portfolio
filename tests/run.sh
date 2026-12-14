#!/bin/bash
# runs on the PC: serve dist with nginx-like headers, run the e2e script
cd "$(dirname "$0")/.."
python3 tests/serve.py 4321 & SP=$!
sleep 1
node tests/e2e.mjs; RC=$?
kill $SP
exit $RC
