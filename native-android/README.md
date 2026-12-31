# S.R. Associates — Native Android Project (Kotlin + Jetpack Compose)

This standalone Android project provides the genuine Kotlin + Jetpack Compose architecture separate from the web platform (and excluded from Cloud Run builds via `.gcloudignore` / `.dockerignore`).

> **Build Environment Notice**: AI Studio runs inside a Linux container without Android Studio, the Android SDK, Gradle wrapper binaries, or a release signing keystore. **No compiled `.apk` or `.aab` binary has been generated here.** Follow the exact steps below on a workstation with Android Studio to build and sign your real release artifacts.

---

## 1. Module Overview

- `app/build.gradle.kts` — Material 3, Navigation Compose, DataStore Preferences, Retrofit/Gson, Coil, Firebase BOM (`auth`, `firestore`, `storage`, `messaging`).
- `ui/theme/Theme.kt` — Deep navy / slate / teal corporate tokens matching the web design system.
- `navigation/AppNavHost.kt` — Bottom navigation (`Home`, `Gallery`, `GIS`, `Tools`, `Settings`) plus secondary route contracts (`instrument_lab`, `quotation`, `projects`, `services`, `team`, `contact`, `survey_ai`, `notifications`, `admin`, `auth`, `privacy`).
- `feature/gis/ExternalLandLinks.kt` — System browser intents to **Maharashtra Bhumi Abhilekh** (`https://bhumiabhilekh.maharashtra.gov.in/Services/View712`) and **LandReport** with honest external-service disclaimer.
- `feature/tools/SurveyCalculators.kt` — Offline Kotlin surveying formulas (Shoelace area, Haversine WGS84, Euclidean local distance, slope-to-HD/VD, whole-circle bearing, perimeter).
- `core/download/ApkDownloadTracker.kt` — Genuine streaming byte-based HTTPS download progress tracker (never fabricates sizes, speeds, or ETAs).

---

## 2. How to Open, Build & Sign in Android Studio

1. Open `/native-android/` in **Android Studio Ladybug (2024.2+)** with **JDK 17**.
2. Install **Android SDK Platform 35** via SDK Manager.
3. Download `google-services.json` from Firebase Console (`praxis-card-j07pf`) and place it at `native-android/app/google-services.json`.
4. Uncomment `id("com.google.gms.google-services")` in `native-android/app/build.gradle.kts`.
5. Click **Sync Project with Gradle Files**.
6. Build debug APK:
   ```bash
   ./gradlew assembleDebug
   ```
7. Build signed Play Store App Bundle (`.aab`):
   - **Build → Generate Signed Bundle / APK → Android App Bundle**
   - Use your private upload keystore (never commit `.jks` or passwords to git).
8. Note that **Google Play approval** is an external review process managed inside Google Play Console.

---

## 3. Shared Backend API Contract (Ready for Future iOS SwiftUI App)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/cms/public` | Public | Published homepage, services, gallery, contact metadata |
| `GET` | `/api/equipment/models` | Public | Registered 3D `.glb`/`.gltf` model records |
| `POST` | `/api/admin/gallery/upload` | Admin Bearer Token | Upload & persist gallery media (Cloud SQL fallback) |
| `POST` | `/api/quotations` | Public / User Bearer | Submit quotation requests |

All FirebaseAuth tokens are sent via `Authorization: Bearer <idToken>`.
