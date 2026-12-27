# Cognexa Android preview

Android 8 or later. The launcher includes a local 25-minute timer. Study tools open the live HTTPS site using a Custom Tab or the default browser. Sign in there to sync progress. The local timer is independent of web study time.

Run `bash android/build.sh` with JDK 17+, Android SDK platform 35, Build Tools 35.0.0 and ANDROID_HOME configured. The build creates and verifies Cognexa-preview.apk. Each build uses a temporary signing key, so replacing a previous preview may require uninstalling it first. This clears local timer state. Use a stable private signing key and a separate application ID for production.
