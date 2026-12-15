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

### Smaller Android downloads

The 1.0.0 APK has 123,718,890 bytes. Its native libraries include 28.67 MB for arm64-v8a, 19.66 MB for armeabi-v7a, 31.02 MB for x86 and 30.31 MB for x86_64. The JavaScript bundle is 4.37 MB. The optional `android-arm` profile targets both ARM architectures with an estimated 62 MB download. The estimate subtracts the two x86 library groups from the measured universal APK. Build and measure before quoting a final size.

Use `npx eas-cli@latest build --platform android --profile android-arm` for an ARM candidate. Keep the universal production APK available for x86 devices. Check the output archive's lib folders, signing certificate and upgrade from the previous APK, then test card scanning and camera upload on real phones before promoting an ARM release.

After checking the APK, set the new URL, checksum and version in .github/workflows/android-apk-release.yml at the repository root and push that workflow to the deployment branch. Its runner downloads the APK, verifies the checksum, and publishes it as a GitHub release asset. Update the download link below for the same release.

Update src/lib/android-release.json with the version and SHA-256 checksum. The VPS deployer checks the private release and includes just the verified APK at /ale-dental-VERSION.apk. The website links to /download. Each new native release needs a new version code and the same Android signing key.
