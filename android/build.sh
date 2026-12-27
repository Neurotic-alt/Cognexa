#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
tools="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p "$out/res/drawable-xxxhdpi" "$out/classes" "$out/dex"
cp ../public/cognexa-512.png "$out/res/drawable-xxxhdpi/cognexa.png"
"$tools/aapt2" compile --dir "$out/res" -o "$out/resources.zip"
"$tools/aapt2" link -o "$out/base.apk" -I "$jar" --manifest AndroidManifest.xml "$out/resources.zip"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jar" -d "$out/classes" MainActivity.java
"$tools/d8" --min-api 26 --lib "$jar" --output "$out/dex" "$out"/classes/app/cognexaai/study/preview/*.class
(cd "$out/dex" && zip -q "$out/base.apk" classes.dex)
"$tools/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
keytool -genkeypair -keystore "$out/preview.p12" -storepass android -keypass android -alias preview -dname "CN=Cognexa Preview" -keyalg RSA -keysize 2048 -validity 3650
"$tools/apksigner" sign --ks "$out/preview.p12" --ks-pass pass:android --out Cognexa-preview.apk "$out/aligned.apk"
"$tools/apksigner" verify --verbose Cognexa-preview.apk
"$tools/aapt" dump badging Cognexa-preview.apk | grep -E '^(package|launchable-activity|sdkVersion|targetSdkVersion):'
sha256sum Cognexa-preview.apk
