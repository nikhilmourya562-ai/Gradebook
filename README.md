# Gradebook Android APK project

This project packages the supplied `gradebook-calculator-mobile.zip` PWA inside a small Android WebView application. The web app files are bundled locally in `app/src/main/assets/gradebook/`; the app does not need a web server to open its main screen.

## Build APKs on GitHub for free

1. Create or open your GitHub repository.
2. Upload **all contents** of this project ZIP to the repository root. The `.github/workflows/android-apk.yml` file must be kept in that exact path.
3. Commit the files to the `main` branch.
4. Open the repository's **Actions** tab.
5. Select **Build Gradebook Android APKs** and wait for the workflow to finish.
6. Open the successful run. Under **Artifacts**, download:
   - `Gradebook-debug-APK` for testing.
   - `Gradebook-release-APK` for distribution.

The workflow builds both APK variants. GitHub Actions usage is subject to the free-plan minutes and storage limits.

## About signing

- The debug APK is signed automatically with Android's debug key and can be installed for testing.
- Without signing secrets, the release APK is generated unsigned. Android generally will not install an unsigned release APK.
- To produce an installable, consistently signed release APK, create a private release keystore and add these repository secrets under **Settings → Secrets and variables → Actions**:
  - `ANDROID_KEYSTORE_BASE64`: Base64 encoding of your `.jks` keystore.
  - `ANDROID_KEYSTORE_PASSWORD`: keystore password.
  - `ANDROID_KEY_ALIAS`: key alias.
  - `ANDROID_KEY_PASSWORD`: key password.

Keep the keystore and passwords private and backed up. Do not commit them to GitHub. Use the same keystore for future updates to the app.

## App details

- Application ID: `com.gradebook.calculator`
- Minimum Android: Android 6.0 (API 23)
- Version: `1.0`
- Web source: original supplied Gradebook PWA files, copied without intentional edits.

## Notes

The PWA's service worker may not behave the same way under Android's `file://` WebView origin as it does when hosted on HTTPS. The app loads the local HTML/CSS/JavaScript assets directly. If the web app relies on service-worker-only functionality, it may need a later native integration adjustment.
