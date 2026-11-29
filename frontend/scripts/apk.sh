#!/bin/sh
# Builds the Android app: frontend/android/app/build/outputs/apk/debug/app-debug.apk
set -eu
cd "$(dirname "$0")/.."
[ -d "${ANDROID_HOME:-}" ] || ANDROID_HOME="$HOME/Android/Sdk"
[ -d "$ANDROID_HOME" ] || { echo "Android SDK not found; set ANDROID_HOME" >&2; exit 1; }
export ANDROID_HOME
npm run build -- --mode android
npx cap sync android
(cd android && ./gradlew assembleDebug --no-daemon -q)
echo "APK: $(pwd)/android/app/build/outputs/apk/debug/app-debug.apk"
