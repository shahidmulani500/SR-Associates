# Security Specification — S.R. Associates Platform

## 1. Data Invariants
1. **Identity Isolation**: `users/{uid}` and `userSettings/{uid}` are readable and writable only by the verified owner (`request.auth.uid == uid`) or verified admin.
2. **No Self-Role Escalation**: On `users/{uid}` creation, non-super-admins may only create `role: "client"`. Updating `role` is restricted to `super_admin`.
3. **Master Gate Subcollections**: Access to `projects/{id}/updates`, `projects/{id}/documents`, `projects/{id}/gisLayers`, and `aiSessions/{id}/messages` derives strictly from parent ownership (`clientUid` / `ownerUid`) or verified `admin`.
4. **Verified Quotations**: Clients may only approve or reject a quotation when `status == "sent"` and `humanVerified == true`.
5. **Immutable Audit Logs**: `auditLogs/{id}` is append-only (`update` and `delete` are denied for everyone, including Super Admin).
6. **Controlled Reset Scope**: Destructive `delete` rules only allow `super_admin` to delete demo items (`isDemo == true`), pending survey requests, or scheduled/cancelled temporary schedules. Real client accounts, active projects, approved quotations, company settings, and audit logs cannot be deleted.
7. **Server Timestamps**: All `createdAt` / `updatedAt` fields must equal `request.time`.
8. **AI Translation Integrity**: Owners may update only cached translation fields (`translationHi`, `translationMr`, `translationEn`) on `aiSessions/{id}/messages/{mid}` without altering original `text` or `role`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with `PERMISSION_DENIED`)
1. Shadow field injection on `users/{uid}` (`isAdmin: true`).
2. Self-elevation on `users/{uid}` create (`role: "super_admin"` by non-owner email).
3. Unverified email spoofing (`email: "shahidmulani500@gmail.com"`, `email_verified: false`).
4. Cross-user PII read (`get /users/otherUid` as client).
5. Blanket collection scrape (`list /users` or `list /surveyRequests` without owner constraint as client).
6. ID poisoning (`projectId` > 128 chars or containing spaces/slashes).
7. Status shortcut on `surveyRequests` create (`status: "accepted"`).
8. Client approving an unverified quotation (`humanVerified: false`).
9. Client modifying `role` or `ownerUid` on an existing `aiSessions` document.
10. Client deleting an approved quotation or active project (`isDemo: false`).
11. Anyone updating or deleting an `auditLogs/{id}` record.
12. Client forging past `createdAt` timestamp (`createdAt != request.time`).
