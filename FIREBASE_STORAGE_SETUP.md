# Firebase Storage Setup & Security Checklist — S.R. Associates

This project is pre-configured to connect client-side uploads to Firebase Storage bucket:

- **Project ID**: `praxis-card-j07pf`
- **Storage Bucket**: `praxis-card-j07pf.firebasestorage.app`
- **Firestore Database ID**: `ai-studio-srassociates-285846fa-5d6c-4a6a-bc14-5a50f90bcd22`

> **Important architectural note**: Existing Cloud SQL PostgreSQL upload routes (`/api/admin/gallery/upload`, `/api/admin/equipment/models`, CMS media) remain intact as the live production fallback so publishing works uninterrupted even before Firebase Storage billing/rules are activated.

---

## 1. Files Added in This Repository

| File | Purpose |
| --- | --- |
| `src/lib/firebaseStorage.ts` | Client-side `firebase/storage` helper with MIME/size validation, resumable progress (`uploadBytesResumable`), cancel handles, retry logic, deletion, and non-blocking Firestore metadata sync (`syncGalleryMediaMetadata`). |
| `storage.rules` | Least-privilege Firebase Storage security rules enforcing public read only on `/public/*`, verified admin-only writes/deletes, strict MIME/size limits, and owner/admin isolation for `/private/users/{uid}/documents/*`. |

---

## 2. Manual Steps Required in Firebase Console

Because AI Studio cannot enable GCP billing or modify project-level IAM ownership on your behalf, complete these one-time steps in the Firebase Console for **`praxis-card-j07pf`**:

1. **Confirm Project Ownership & Billing (Blaze Plan)**
   - Open [Firebase Console](https://console.firebase.google.com/project/praxis-card-j07pf/storage).
   - Newer Firebase Storage buckets (`*.firebasestorage.app`) require the **Blaze (pay-as-you-go)** billing plan (free tier quotas still apply before charges start).
2. **Initialize the Default Storage Bucket**
   - Click **Get Started** under **Build → Storage** if the bucket is not yet created.
   - Select a region close to users (e.g., `asia-south1` Mumbai or `asia-east1`).
3. **Deploy `storage.rules`**
   - Paste the contents of `/storage.rules` into **Storage → Rules → Publish**, OR run locally with the Firebase CLI:
     ```bash
     firebase deploy --only storage --project praxis-card-j07pf
     ```
   - **Important for named Firestore DB**: If your additional admins are stored in the named Firestore database `ai-studio-srassociates-285846fa-5d6c-4a6a-bc14-5a50f90bcd22` rather than `(default)`, update the `firestore.exists(...)` database path in `storage.rules` once your Console confirms multi-DB lookup support, OR add custom admin claims (`request.auth.token.admin == true`).
     - The bootstrap super-admin (`shahidmulani500@gmail.com`) is already authorized directly by verified email token claim.
4. **Configure CORS (Required for browser canvas/3D model loading)**
   - If loading `.glb`/`.gltf` or cropped canvas images across origins, apply CORS via Google Cloud Shell:
     ```bash
     echo '[{"origin":["*"],"method":["GET","HEAD"],"maxAgeSeconds":3600}]' > cors.json
     gsutil cors set cors.json gs://praxis-card-j07pf.firebasestorage.app
     ```
5. **Quota & Cost Guardrails**
   - Images: max 15 MB (8 MB avatars), JPG/PNG/WEBP only.
   - Videos: max 120 MB, MP4/WEBM only.
   - 3D Models: max 60 MB, `.glb`/`.gltf` only.
   - Private Client Documents: max 25 MB, PDF/JPG/PNG/WEBP only.
   - Enable budget alerts in Google Cloud Billing to prevent unexpected egress spikes.

---

## 3. Why Server-Side `firebase-admin` Storage Writes Are Not Used Yet

Per security policy, `src/lib/firebase-admin.ts` only verifies Firebase Auth ID tokens (`verifyIdToken()`), which requires zero IAM service-account permissions. Server-side `firebase-admin` Storage or Firestore writes should only be enabled after you confirm full IAM ownership and bind a dedicated service account inside your own GCP/Firebase deployment.
