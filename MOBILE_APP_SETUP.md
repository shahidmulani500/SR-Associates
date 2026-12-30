# SR Associates — Native Android & iOS Build Guide

This repository now includes **both** generated Capacitor 7 native projects—`android/` and `ios/`—already synced with the full production web bundle (`dist/`). Every feature (Home, 7+7 Leica Total Station & Trimble GPS showcase, 3D Viewer, SurveyX AI, GIS Map Explorer, Client Portal, Projects, Gallery, Team Profiles, Working Process, Settings, and Admin Panel) shares the exact same Express & Cloud SQL PostgreSQL backend.

> **Important Note on Signed Binaries**: Cloud Linux environments cannot run Android Studio/Gradle signing or macOS Xcode (`xcodebuild` / CocoaPods). Therefore, the signed `.apk`, `.aab`, and `.ipa` store binaries must be compiled and signed on your local machine using the steps below. The live browser **Install App** button installs the separate Progressive Web App (PWA) version directly on supported phones and desktops.

## Prerequisites
- **Node.js 20 or 22 LTS**
- **Android Builds**: Android Studio (with Android SDK & JDK 17+)
- **iOS Builds**: macOS with Xcode 15+ and CocoaPods

## 1. Rebuild & Sync After Future Web Changes
Whenever you update website features or styles:
```bash
npm run mobile:sync
```
This rebuilds `dist/` and copies it into both `android/app/src/main/assets/public` and `ios/App/App/public`.

## 2. Build Signed Android App (APK / AAB)
```bash
npm run mobile:open:android
```
In Android Studio:
1. Let Gradle sync complete.
2. Go to **Build → Generate Signed Bundle / APK**.
3. Choose **Android App Bundle (.aab)** for Google Play or **APK (.apk)** for direct installation.
4. Select your release keystore and finish building.

*(Permissions pre-configured in `android/app/src/main/AndroidManifest.xml`: Internet, Network State, Fine/Coarse Location, Camera, Read Media Images, Post Notifications, and Vibrate.)*

## 3. Build Signed iOS App (IPA)
On macOS:
```bash
cd ios/App && pod install && cd ../..
npm run mobile:open:ios
```
In Xcode:
1. Open the `App` target → **Signing & Capabilities**.
2. Select your **Apple Developer Team** and verify bundle ID `in.srassociates.survey`.
3. Select **Product → Archive** → distribute via TestFlight or App Store Connect.

*(Usage descriptions and URL scheme `SRAssociates://` are pre-configured in `ios/App/App/Info.plist`.)*

## 4. App Icons & Splash Screens
- Web/PWA icons live in `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`, and `public/apple-touch-icon.png`.
- To regenerate native Android mipmaps and iOS AppIcon sets from a single 1024×1024 source, install `@capacitor/assets` locally and run `npx capacitor-assets generate`.

## 5. Live Bidirectional Sync
Both the website/PWA and the native Android/iOS apps talk to the same backend and Cloud SQL database, so updates in Admin reflect across every device immediately.
