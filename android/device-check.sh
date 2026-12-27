#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image="system-images;android-30;default;x86_64"
sudo apt-get update -qq
sudo apt-get install -y libpulse0 libxkbcommon-x11-0 libxcb-cursor0
df -h /home
sdkmanager "emulator" "$image"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd -d pixel_2 -n CognexaTest -k "$image" --force
if [[ ! -f "$ANDROID_AVD_HOME/CognexaTest.ini" ]]; then
  avd_ini=$(find "$HOME" "$RUNNER_TEMP" -name CognexaTest.ini -print -quit)
  test -n "$avd_ini"
  export ANDROID_AVD_HOME="$(dirname "$avd_ini")"
fi
emulator -list-avds
if [[ ! -w /dev/kvm ]]; then sudo setfacl -m "u:$(whoami):rw" /dev/kvm; fi
adb start-server
emulator -avd CognexaTest -no-window -no-audio -no-boot-anim -no-snapshot -gpu software -no-metrics -memory 2048 -cores 2 -partition-size 1024 >"$RUNNER_TEMP/emulator.log" 2>&1 &
pid=$!
trap 'tail -60 "$RUNNER_TEMP/emulator.log"; adb emu kill || true' EXIT
for i in {1..90}; do
  kill -0 "$pid" || exit 1
  if timeout 4 adb shell getprop sys.boot_completed 2>/dev/null | grep -q 1; then break; fi
  sleep 2
done
adb devices
timeout 5 adb shell getprop sys.boot_completed | grep -q 1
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
