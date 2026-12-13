# Ale Dental Android app

The Expo project is @aledental/ale-dental. The Android package is np.com.aledental.app. Release builds connect to https://aledental.com.np.

## Development

Run these commands from mobile.

```bash
npm ci
npx expo start
npx tsc --noEmit
npx expo-doctor
```

Patient login uses a printed card ID or QR identifier and SMS to the registered phone. Staff sign in using their clinic email and password. Authenticator login is currently disabled at the clinic's request.

## Build an APK

Sign in to the authorized Expo account. Android signing credentials are managed by Expo. Retain access to this account so future APKs can update the installed application.

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile production
```

The production profile in eas.json generates an APK and increments the Android version code. Keep EXPO_PUBLIC_API_URL pointed at the clinic HTTPS API. Public environment variables are included in the application.

After checking the APK, set the new URL, checksum and version in .github/workflows/android-apk-release.yml at the repository root and push that workflow to the deployment branch. Its runner downloads the APK, verifies the checksum, and publishes it as a GitHub release asset. Update the download link below for the same release.

Publish it as a GitHub release asset and update src/data/mobile-release.ts in the web application with the version, asset URL and SHA-256 checksum. The website links to /download. Each new native release needs a new version code and the same Android signing key.
