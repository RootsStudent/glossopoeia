#!/bin/sh
# Rebuilds public/studio/example.json (the Latin to Italian example). Run from the repository root.
set -e
cat scripts/example-italian/build_head.py scripts/example-italian/build_tail.py > /tmp/example-italian-build.py
python3 /tmp/example-italian-build.py
