# SR Associates — Native Android & iOS Build Guide

This project is pre-configured with **Capacitor** (`capacitor.config.ts`) so the exact same full-feature SR Associates application—including Home, 7+7 Leica Total Station & Trimble GPS showcase, SurveyX AI, GIS Map Explorer, Client Portal, Projects, Gallery, Team Profiles, Working Process, Settings, and Admin Panel—runs natively inside Android and iOS wrappers using the shared Express & Cloud SQL PostgreSQL backend.

> **Important Note on Native Binaries**: This cloud environment builds and verifies the production web bundle (`dist/`), icons, and Capacitor configuration, but cannot directly invoke Android Studio/Gradle or Xcode to sign `.apk`, `.aab`, or `.ipa` files. Run the steps below on your local machine to generate the signed native app builds.

## Prerequisites
- **Node.js 20+**
- **Android Builds**: Android Studio (with Android SDK & JDK 17+)
- **iOS Builds**: macOS with Xcode 15+ and CocoaPods

## 1. Install Capacitor CLI & Platform Packages (Local Machine)
```bash
npm install
npm install --save-dev @capacitor/cli
npm install @capacitor/core @capacitor/android @capacitor/ios
```

## 2. Build the Production Bundle
```bash
npm run mobile:build
```

## 3. Generate Native Android & iOS Projects
```bash
npm run mobile:add:android
npm run mobile:add:ios
npm run mobile:sync
```

## 4. Open & Build Signed Release Binaries
- **Android (APK / AAB for Google Play)**:
  ```bash
  npm run mobile:open:android
  ```
  In Android Studio: **Build → Generate Signed Bundle / APK** → choose your keystore → export `.aab` (Play Store) or `.apk` (direct install).
- **iOS (IPA for TestFlight / App Store)**:
  ```bash
  npm run mobile:open:ios
  ```
  In Xcode: select your Apple Developer Team under **Signing & Capabilities** → **Product → Archive** → distribute via App Store Connect / TestFlight.

## 5. Bidirectional Live Sync
- Both the website and native mobile app connect to the **same API and Cloud SQL database**.
- Any update made in the Admin Panel (equipment photos, team profiles, gallery photos, working process, or contact details) reflects across both web and mobile immediately.
- Personal user preferences (Badam Light / Pitch Black Dark theme, language, text size, reduced motion, sidebar layout, image framing) are saved individually per user without altering company-wide settings.
