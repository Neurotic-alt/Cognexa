#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build/input/java build/input/res/drawable-xxxhdpi
cp MainActivity.java build/input/java/
cp ../public/cognexa-512.png build/input/res/drawable-xxxhdpi/cognexa.png
gradle --no-daemon assembleRelease bundleRelease
unzip -tq build/outputs/bundle/release/*.aab
sha256sum build/outputs/bundle/release/*.aab
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
tools="$ANDROID_HOME/build-tools/35.0.0"
keytool -genkeypair -keystore "$out/preview.p12" -storepass android -keypass android -alias preview -dname "CN=Cognexa Preview" -keyalg RSA -keysize 2048 -validity 3650
"$tools/apksigner" sign --ks "$out/preview.p12" --ks-pass pass:android --out Cognexa-preview.apk build/outputs/apk/release/*-unsigned.apk
"$tools/apksigner" verify --verbose --print-certs Cognexa-preview.apk
"$tools/aapt" dump badging Cognexa-preview.apk | grep -E '^(package|launchable-activity|sdkVersion|targetSdkVersion):'
sha256sum Cognexa-preview.apk

# Exercise the release signing process only against a disposable test identity.
COGNEXA_STORE_PASSWORD=android bash sign-bundle.sh build/outputs/bundle/release/*.aab "$out/preview.p12" preview "$out/test.aab"
