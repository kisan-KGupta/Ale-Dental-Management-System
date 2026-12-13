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

Card ID sign-in needs no SMS. At reception, verify the patient in person. In Patients → patient profile → Patient Card / QR, choose Show setup QR. The patient enters or scans their existing Card ID in the Android app and taps Link this phone to scan that private QR. The setup QR expires after five minutes and works once. The printed patient barcode and public lookup QR identify a patient but cannot authorize a new phone. One phone per patient can be linked for up to a year. A replacement link takes effect when scanned. Disconnect phone revokes card access, including active card sessions. Sign-out retains the phone link until the patient chooses Forget this phone on the sign-in screen.

Mobile No. uses SMS to the registered phone. Staff sign in using their clinic email and password.

## Build an APK

Sign in to the authorized Expo account. Android signing credentials are managed by Expo. Retain access to this account so future APKs can update the installed application.

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile production
```

The production profile in eas.json generates an APK and increments the Android version code. Keep EXPO_PUBLIC_API_URL pointed at the clinic HTTPS API. Public environment variables are included in the application.

After checking the APK, set the new URL, checksum and version in .github/workflows/android-apk-release.yml at the repository root and push that workflow to the deployment branch. Its runner downloads the APK, verifies the checksum, and publishes it as a GitHub release asset. Update the download link below for the same release.

Publish it as a GitHub release asset and update src/data/mobile-release.ts in the web application with the version, asset URL and SHA-256 checksum. The website links to /download. Each new native release needs a new version code and the same Android signing key.
