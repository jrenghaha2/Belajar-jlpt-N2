# Security Specification — N2 Jago Cloud Sync

## 1. Data Invariants
1. **Strict Private Ownership**: Every document under `/users/{userId}` and `/users/{userId}/progress/{progressId}` belongs exclusively to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile or progress.
2. **Verified Email Requirement**: All authenticated reads and writes require `request.auth.token.email_verified == true` (guaranteed by Google Sign-In).
3. **Master Gate Parent Existence**: A progress document `/users/{userId}/progress/{progressId}` can only be read, created, updated, or deleted if its parent document `/users/{userId}` exists.
4. **Immutable Ownership & Creation Timestamps**: `uid` (on UserProfile), `ownerId` (on UserProgress), and `createdAt` (on both) are immutable after creation.
5. **Server Timestamp Enforcement**: `createdAt == request.time` on create and `updatedAt == request.time` on create and update.
6. **Volumetric & Schema Bounds**: Strict `hasAll` + `hasOnly` allowlists prevent shadow/ghost fields, every string has `.size()` bounds, every array/map has `.size()` caps, and path IDs enforce `^[a-zA-Z0-9_\-]+$` (<= 128 chars).
7. **No Collection Enumeration**: `allow list: if false;` on both `/users` and `/users/{userId}/progress` prevents scraping or listing.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read (`GET /users/uidA`)**: `auth = null` -> MUST return `PERMISSION_DENIED`.
2. **Cross-User PII Read (`GET /users/uidA` as `uidB`)**: Non-owner attempting to read `email` -> MUST return `PERMISSION_DENIED`.
3. **Unverified Email Spoof (`CREATE /users/uidA` with `email_verified: false`)**: -> MUST return `PERMISSION_DENIED`.
4. **Shadow/Ghost Field Injection (`CREATE /users/uidA` with `isAdmin: true`)**: Extra key not in `hasOnly` -> MUST return `PERMISSION_DENIED`.
5. **Identity Spoofing (`CREATE /users/uidA/progress/main` with `ownerId: "uidB"`)**: `ownerId != request.auth.uid` -> MUST return `PERMISSION_DENIED`.
6. **Orphaned Progress Write (`CREATE /users/uidA/progress/main` without parent `/users/uidA`)**: Master Gate `exists()` fails -> MUST return `PERMISSION_DENIED`.
7. **ID Poisoning (`CREATE /users/uidA/progress/../../../evil` or >128 chars)**: Fails `isValidId()` -> MUST return `PERMISSION_DENIED`.
8. **Client Timestamp Forgery (`CREATE /users/uidA` with `createdAt: "2020-01-01"`)**: Fails `createdAt == request.time` -> MUST return `PERMISSION_DENIED`.
9. **Immutable Field Tampering (`UPDATE /users/uidA/progress/main` modifying `createdAt` or `ownerId`)**: Fails `affectedKeys().hasOnly(...)` & immutability -> MUST return `PERMISSION_DENIED`.
10. **Value Poisoning (`UPDATE /users/uidA` with `displayName: "A".repeat(500)` or `avatarColor: "red"`)**: Fails `isValidUserProfile()` bounds/regex -> MUST return `PERMISSION_DENIED`.
11. **Array Flooding / Type Poisoning (`UPDATE /users/uidA/progress/main` with `masteredKanji: [12345]` or 5000 items)**: Fails Total Array Guard -> MUST return `PERMISSION_DENIED`.
12. **Collection Enumeration (`LIST /users` or `LIST /users/uidA/progress`)**: Blanket list forbidden -> MUST return `PERMISSION_DENIED`.
