#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image="system-images;android-35;google_apis;x86_64"
sdkmanager "emulator" "$image"
echo no | avdmanager create avd -n CognexaTest -k "$image" --force
if [[ ! -w /dev/kvm ]]; then sudo setfacl -m "u:$(whoami):rw" /dev/kvm; fi
emulator -avd CognexaTest -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >"$RUNNER_TEMP/emulator.log" 2>&1 &
trap 'adb emu kill || true' EXIT
adb wait-for-device
until adb shell getprop sys.boot_completed | grep -q 1; do sleep 2; done
adb shell input keyevent 82
adb install android/Cognexa-preview.apk
app=app.cognexaai.study.google
adb shell am start -W -a app.cognexaai.TIMER -n "$app/.MainActivity"
sleep 3
adb shell uiautomator dump /sdcard/check.xml
adb shell cat /sdcard/check.xml | grep '25:00' >/dev/null
echo 'Offline timer displayed'
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 5
adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | head -4
if adb logcat -d -b crash | grep -F "$app"; then exit 1; fi
echo 'Launcher completed without an app crash'
