#!/usr/bin/env bash
set -euo pipefail

export JAVA_HOME=/root/.local/share/mise/installs/java/17.0.20+101
export PATH="$JAVA_HOME/bin:$PATH"
export ANDROID_HOME=/opt/android-sdk
export ANDROID_SDK_ROOT=/opt/android-sdk
mkdir -p "$ANDROID_HOME/cmdline-tools" /workspace/jiu/logs
cd /tmp

echo "[1/4] download cmdline-tools"
curl -fL --retry 3 -o cmdline-tools.zip https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip
rm -rf "$ANDROID_HOME/cmdline-tools/latest" /tmp/cmdline-tools-unzip
mkdir -p /tmp/cmdline-tools-unzip
unzip -q cmdline-tools.zip -d /tmp/cmdline-tools-unzip
mv /tmp/cmdline-tools-unzip/cmdline-tools "$ANDROID_HOME/cmdline-tools/latest"

echo "[2/4] accept licenses"
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null 2>&1 || true

echo "[3/4] install sdk packages"
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006"

echo "[4/4] download gradle 9.4.1"
curl -fL --retry 3 -o gradle.zip https://services.gradle.org/distributions/gradle-9.4.1-bin.zip
rm -rf /opt/gradle-9.4.1
unzip -q gradle.zip -d /opt
chmod +x /opt/gradle-9.4.1/bin/gradle

echo "SETUP_DONE"
ls "$ANDROID_HOME/platforms" "$ANDROID_HOME/build-tools" "$ANDROID_HOME/ndk"
/opt/gradle-9.4.1/bin/gradle --version | head -6
