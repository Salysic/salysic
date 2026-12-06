#!/bin/bash
set -e
export JAVA_HOME=/root/.local/share/mise/installs/java/17.0.20+101
export ANDROID_HOME=/opt/android-sdk
cd /workspace
git fetch origin smart-rescue-app
mkdir -p jiu/app
git archive FETCH_HEAD | tar -x -C jiu/app
cd /workspace/jiu/app
cp -r android /workspace/jiu/android_config_backup
echo "PHASE npm"
npm install --no-audit --no-fund
echo "PHASE sdk"
bash setup_android.sh
echo "PHASE gradle-dist"
curl -fsSL -o /tmp/gradle-9.4.1-bin.zip https://services.gradle.org/distributions/gradle-9.4.1-bin.zip
unzip -q -o /tmp/gradle-9.4.1-bin.zip -d /opt
echo "PHASE prebuild"
CI=1 npx expo prebuild --platform android --no-install
cp /workspace/jiu/android_config_backup/gradle.properties android/gradle.properties
cp /workspace/jiu/android_config_backup/local.properties android/local.properties
cp /workspace/jiu/android_config_backup/gradle/wrapper/gradle-wrapper.properties android/gradle/wrapper/gradle-wrapper.properties
printf 'android.enablePngCrunchInReleaseBuilds=false\norg.gradle.vfs.watch=false\n' >> android/gradle.properties
echo "PHASE build"
cd android
/opt/gradle-9.4.1/bin/gradle :app:assembleRelease --no-daemon --max-workers=1
echo "ALL_DONE"
