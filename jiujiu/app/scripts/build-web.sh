#!/bin/sh
# 构建 Expo Web（H5）预览版并同步到服务端静态目录。
# 用法：npm run build:web
set -eu
cd "$(dirname "$0")/.."
rm -rf dist
npx expo export --platform web
# 构建产物里 expo-router 的图标目录名为 node_modules，会被部署平台判定为禁用路径，改名为 vendor。
if [ -d dist/assets/node_modules ]; then
  mv dist/assets/node_modules dist/assets/vendor
  grep -rl "assets/node_modules/" dist/_expo | while read -r f; do
    perl -pi -e 's{assets/node_modules/}{assets/vendor/}g' "$f"
  done
fi
rm -rf ../server/public/app
cp -R dist ../server/public/app
echo "H5 已更新到 server/public/app，部署后访问 /app/"
