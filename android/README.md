# Cognexa Mobile 0.2

Android 8+. The dashboard loads directly inside a WebView restricted to Cognexa for top-level navigation. Use email and password. Chrome sessions are separate and external sign-in redirects are blocked. Study pages require an internet connection. The local 25-minute timer is available from the connection error screen. Use Android Back to navigate and the system picker to attach study files.

Run `bash android/build.sh` with JDK 17+, Android SDK platform 35, Build Tools 35.0.0 and ANDROID_HOME configured. The signed preview uses a temporary key. It installs alongside version 0.1 under a different application ID. Future builds with a different key require uninstalling this preview first. Sync important data before removing any build.
