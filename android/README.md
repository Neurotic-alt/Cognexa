# Cognexa 0.4

Android 8+. Open the app and use Cognexa's Google sign-in. The AndroidX Trusted Web Activity uses the browser's own session throughout. Chrome handles Google authentication and the redirect to the Cognexa dashboard. An unverified domain or unsupported browser can show the browser toolbar. Long-press the launcher icon to reach the offline timer.

Run bash android/build.sh with Gradle 8.11.1, Java 17, Android SDK 36 and build tools 35.0.0. Each CI preview receives a new temporary signing identity. For full-screen verification publish the matching certificate fingerprint in the site's Digital Asset Links statement. An official release requires a stable private signing key.

The Android preview workflow also produces an **unsigned** API 36 bundle at `build/outputs/bundle/release/`. The bundle is for production signing and internal testing only. A preview APK cannot update an installation with another signing key. Existing installations can use web improvements without reinstalling.

See [launch checklist](../docs/launch.md) for signing and device checks.

## Signing a Play upload

Keep the upload keystore outside the repository and backed up privately. On a trusted machine with a JDK and Bash, use `bash android/sign-bundle.sh unsigned.aab /private/path/upload.p12 upload /private/path/signed.aab` with the actual alias and paths. Enter the password at the local prompt. Compare the printed certificate with the upload certificate in Play Console. Use the Play **app signing** certificate for website verification. CI validates signing with a temporary identity and deletes that signed test bundle.
