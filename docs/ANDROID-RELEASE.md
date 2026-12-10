# Android release APK

The Android wrapper builds one signed release APK. It does not publish Android App Bundles or debug APKs.

## Required GitHub Actions secrets

Add these repository secrets under **Settings → Secrets and variables → Actions**:

- `ANDROID_KEYSTORE_BASE64`: base64-encoded contents of the private release keystore.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: key alias inside the keystore.
- `ANDROID_KEY_PASSWORD`: private key password.

Create a long-lived signing key once and keep a secure offline backup. Never commit the keystore or its passwords to Git.

Example key generation:

```bash
keytool -genkeypair -v -keystore shytphone-release.jks \
  -storetype PKCS12 -keyalg RSA -keysize 3072 -validity 10000 \
  -alias shytphone-release
base64 -w0 shytphone-release.jks
```

Copy the base64 output into `ANDROID_KEYSTORE_BASE64`, then add the three password/alias values as separate secrets. Do not regenerate the key for future updates: Android only accepts an in-place update when the APK is signed with the same key.

## Build and publish

Push the Android wrapper changes to the `apk` branch or run **Build and release Shytphone APK** manually. The workflow:

1. Syncs the current `main` web app into the Android assets.
2. Builds `assembleRelease` only.
3. Signs the APK using the repository secrets.
4. Publishes `Shytphone-v1.1.0.apk` as a GitHub Release asset.

Only the APK is published; no AAB or debug APK is uploaded.
