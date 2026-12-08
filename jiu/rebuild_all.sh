#!/bin/bash
# 智护方舟 APK 重建链 v2：构建完成后立即推送 GitHub 备份并打包 zip
set -e
export JAVA_HOME=/root/.local/share/mise/installs/java/17.0.20+101
export ANDROID_HOME=/opt/android-sdk
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
cd /workspace/jiu/app

echo "=== STEP 1/9: npm install ==="
npm install --no-audit --no-fund

echo "=== STEP 2/9: Android SDK (platform 37 / build-tools 37 / NDK 27.1) ==="
bash setup_android.sh

echo "=== STEP 3/9: Gradle 9.4.1 ==="
if [ ! -x /opt/gradle-9.4.1/bin/gradle ]; then
  curl -fsSL -o /tmp/gradle-9.4.1-bin.zip https://services.gradle.org/distributions/gradle-9.4.1-bin.zip
  unzip -q -o /tmp/gradle-9.4.1-bin.zip -d /opt
fi

echo "=== STEP 4/9: expo prebuild ==="
CI=1 npx expo prebuild --platform android --no-install

echo "=== STEP 5/9: 恢复已调优的构建配置 ==="
git -C /workspace show FETCH_HEAD:android/gradle.properties > android/gradle.properties
git -C /workspace show FETCH_HEAD:android/local.properties > android/local.properties

echo "=== STEP 6/9: assembleRelease (arm64-v8a) ==="
cd android
/opt/gradle-9.4.1/bin/gradle :app:assembleRelease --no-daemon --max-workers=1

echo "=== STEP 7/9: 校验并复制 APK ==="
APK=app/build/outputs/apk/release/app-release.apk
ls -la "$APK"
/opt/android-sdk/build-tools/37.0.0/aapt2 dump badging "$APK" | head -4
/opt/android-sdk/build-tools/37.0.0/apksigner verify --print-certs "$APK" | head -4
cp "$APK" "/workspace/jiu/智护方舟-1.0.0-arm64.apk"
cp "$APK" "/workspace/智护方舟-1.0.0-arm64.apk"

echo "=== STEP 8/9: 立即推送 APK 到 GitHub 永久备份 ==="
cd /workspace
rm -rf /tmp/apk-push
git worktree prune
git worktree add --detach /tmp/apk-push FETCH_HEAD
cp "/workspace/jiu/智护方舟-1.0.0-arm64.apk" /tmp/apk-push/smart-rescue-1.0.0-arm64.apk
git -C /tmp/apk-push config user.name 'trae-solo-agent [origin=ide]'
git -C /tmp/apk-push config user.email 'solo-agent@trae.ai'
git -C /tmp/apk-push add -f smart-rescue-1.0.0-arm64.apk
git -C /tmp/apk-push commit -m '备份 release APK：智护方舟 v1.0.0 arm64-v8a'
git -C /tmp/apk-push push origin HEAD:smart-rescue-app && echo "GITHUB_PUSH_OK" || echo "GITHUB_PUSH_FAILED"

echo "=== STEP 9/9: 打包全部产出为 zip ==="
cd /workspace
zip -r -q "jiu-交付包.zip" jiu -x "*/node_modules/*" "*/.expo/*" "*/.gradle/*" "*/.cxx/*" "*/.kotlin/*" "*/build/*" "*/dist/*"
ls -la /workspace/jiu-交付包.zip
echo "=== ALL_DONE ==="
