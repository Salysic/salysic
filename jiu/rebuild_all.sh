#!/bin/bash
# 智护方舟 APK 重建链（沙箱重置后从 GitHub 分支恢复构建）
set -e
export JAVA_HOME=/root/.local/share/mise/installs/java/17.0.20+101
export ANDROID_HOME=/opt/android-sdk
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
cd /workspace/jiu/app

echo "=== STEP 1/7: npm install ==="
npm install --no-audit --no-fund

echo "=== STEP 2/7: Android SDK (platform 37 / build-tools 37 / NDK 27.1) ==="
bash setup_android.sh

echo "=== STEP 3/7: Gradle 9.4.1 ==="
if [ ! -x /opt/gradle-9.4.1/bin/gradle ]; then
  curl -fsSL -o /tmp/gradle-9.4.1-bin.zip https://services.gradle.org/distributions/gradle-9.4.1-bin.zip
  unzip -q -o /tmp/gradle-9.4.1-bin.zip -d /opt
fi
/opt/gradle-9.4.1/bin/gradle --version | head -6

echo "=== STEP 4/7: expo prebuild ==="
CI=1 npx expo prebuild --platform android --no-install

echo "=== STEP 5/7: 恢复已调优的构建配置 ==="
git -C /workspace show FETCH_HEAD:android/gradle.properties > android/gradle.properties
git -C /workspace show FETCH_HEAD:android/local.properties > android/local.properties
tail -5 android/gradle.properties

echo "=== STEP 6/7: assembleRelease (arm64-v8a, 低内存单 worker) ==="
cd android
/opt/gradle-9.4.1/bin/gradle :app:assembleRelease --no-daemon --max-workers=1

echo "=== STEP 7/7: 校验并复制 APK ==="
APK=app/build/outputs/apk/release/app-release.apk
ls -la "$APK"
/opt/android-sdk/build-tools/37.0.0/aapt2 dump badging "$APK" | head -4
/opt/android-sdk/build-tools/37.0.0/apksigner verify --print-certs "$APK" | head -4
cp "$APK" "/workspace/jiu/智护方舟-1.0.0-arm64.apk"
cp "$APK" "/workspace/智护方舟-1.0.0-arm64.apk"
echo "=== BUILD_ALL_DONE ==="
