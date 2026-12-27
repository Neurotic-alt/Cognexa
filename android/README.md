# Cognexa 0.4

Android 8+. Open the app and use Cognexa's Google sign-in. The AndroidX Trusted Web Activity uses the browser's own session throughout. Chrome handles Google authentication and the redirect to the Cognexa dashboard. An unverified domain or unsupported browser can show the browser toolbar. Long-press the launcher icon to reach the offline timer.

Run bash android/build.sh with Gradle 8.11.1, Java 17, Android SDK 36 and build tools 35.0.0. Each CI preview receives a new temporary signing identity. For full-screen verification publish the matching certificate fingerprint in the site's Digital Asset Links statement. An official release requires a stable private signing key.

The Android preview workflow also produces an **unsigned** API 36 bundle at `build/outputs/bundle/release/`. The bundle is for production signing and internal testing only. A preview APK cannot update an installation with another signing key. Existing installations can use web improvements without reinstalling.

See [launch checklist](../docs/launch.md) for signing and device checks.
