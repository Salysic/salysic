#!/bin/bash
set -e
export JAVA_HOME=/root/.local/share/mise/installs/java/17.0.20+101
export PATH="$JAVA_HOME/bin:$PATH"
SDK=/opt/android-sdk
mkdir -p "$SDK/cmdline-tools"
cd /tmp
if [ ! -d "$SDK/cmdline-tools/latest" ]; then
  curl -fsSL -o cmdtools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
  unzip -q -o cmdtools.zip -d "$SDK/cmdline-tools"
  mv "$SDK/cmdline-tools/cmdline-tools" "$SDK/cmdline-tools/latest"
fi
export ANDROID_HOME="$SDK"
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null 2>&1 || true
"$SDK/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006"
echo "SDK_SETUP_DONE"
