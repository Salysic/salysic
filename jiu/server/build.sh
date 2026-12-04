#!/bin/sh
set -eu
cd "$(dirname "$0")"
npm ci --omit=dev
rm -rf dist
mkdir -p dist
cp -r src public package.json run.sh dist/
cp -r node_modules dist/
echo "build done"
