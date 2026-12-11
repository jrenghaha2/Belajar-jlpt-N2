# Security Specification — N2 Jago Cloud Sync

## 1. Data Invariants & Actual Limits
1. **Strict Private Ownership**: Every document under `/users/{userId}` and `/users/{userId}/progress/{progressId}` belongs exclusively to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile or progress.
2. **Verified Email Requirement**: All authenticated reads and writes require `request.auth.token.email_verified == true` (guaranteed by Google Sign-In).
3. **Master Gate Parent Existence**: A progress document `/users/{userId}/progress/{progressId}` can only be read, created, updated, or deleted if its parent document `/users/{userId}` exists (`hasParentUser(userId)`). Progress creation and updates are locked to `progressId == 'main'`.
4. **Immutable Ownership, Schema Version & Creation Timestamps**: `uid` (on `UserProfile`), `ownerId` and `version` (on `UserProgress`), and `createdAt` (on both) are immutable after creation.
5. **Server Timestamp Enforcement**: `createdAt == request.time` on create and `updatedAt == request.time` on create and update.
6. **Path & Identity ID Hardening**: `userId`, `progressId`, `UserProfile.uid`, and `UserProgress.ownerId` all enforce `isValidId()` (`1..128` chars, `^[a-zA-Z0-9_\-]+$`).
7. **Strict Allowlists & Actual Volumetric Caps**:
   - `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update block all shadow/ghost fields.
   - **Text field bounds**:
     - `UserProfile.displayName` & `UserProgress.profile.displayName`: `1..60` chars
     - `UserProfile.avatarColor` & `UserProgress.profile.avatarColor`: exact `7` chars (`^#[0-9a-fA-F]{6}$`)
     - `UserProfile.email` (optional): `3..120` chars
     - `lastStudyDate`, `lastFreezeUsedWeek`, `examGoal.examDate`, `reminder.lastNotifiedDate`: `0..20` chars
     - `reminder.time`: `4..10` chars (`^\d{2}:\d{2}$`)
     - `lastDiagnostic.date`: `0..40` chars
   - **Numeric bounds**:
     - `version == 2`, `xp: 0..10,000,000`, `streak / bestStreak: 0..10,000`, `freezeCountUsed: 0..5,000`
     - `examGoal`: `dailyCardGoal: 1..500`, `newCardsPerDay: 0..200`, `weeklyDaysGoal: 1..7`, `weeklyXpGoal: 0..100,000`
   - **String list guards (`isStringListBounded`)**: Validates **every** element is a non-empty string (`val.join('|')` fails closed on any non-string element at any index, `!val.hasAny([''])` rejects empty strings, first/last elements `1..128` chars, joined size `<= maxItems * 129`):
     - `masteredKanji`, `hardKanji`, `masteredKotoba`, `hardKotoba`: max `2,000`
     - `learnedBunpou`: max `500`
     - `completedDokkai`, `completedListening`: max `200`
     - `lastDiagnostic.weakTags`: max `30`
   - **Map & Map-list guards**:
     - `srs`: max `3,000` keys; `cardNotes`: max `1,500` keys; `activity`: max `1,000` keys
     - `syncMeta.fieldUpdatedAt` & `syncMeta.tombstones`: max `1,000` keys each
     - `accuracyHistory`: max `300` maps; `mistakeBank`: max `150` maps
     - `quizSessions`, `mockHistory`, `customDecks`: max `50` maps each (Firestore Rules v2 lacks list iteration for maps, so rules verify `list`, cap `.size()`, and verify `val[0] is map && val[val.size() - 1] is map`)
   - **Client payload guard (`src/utils/cloudSync.ts`)**:
     - `CLOUD_PAYLOAD_WARN_BYTES = 800,000` (~781 KB)
     - `CLOUD_PAYLOAD_SAFE_MAX_BYTES = 960,000` (~938 KB — triggers oldest `quizSessions` trimming down to 5 sessions)
     - `CLOUD_PAYLOAD_MAX_BYTES = 1,048,576` (1 MiB — hard pre-send abort before Firestore if still exceeded, advising local JSON Backup export; any truncation of `srs` or `customDecks` always surfaces a user warning).
8. **No Collection Enumeration**: `allow list: if false;` on both `/users` and `/users/{userId}/progress` prevents scraping or listing.

## 2. The "Dirty Dozen" Adversarial Payloads
All 12 scenarios are verified structurally in `firestore.rules.test.ts` and executed against the Firestore Emulator in `tests/firestore.emulator.test.ts`:

1. **Unauthenticated Read (`GET /users/uidA`)**: `auth = null` -> MUST return `PERMISSION_DENIED`.
2. **Cross-User PII Read (`GET /users/uidA` as `uidB`)**: Non-owner attempting to read `email` -> MUST return `PERMISSION_DENIED`.
3. **Unverified Email Spoof (`CREATE /users/uidA` with `email_verified: false`)**: -> MUST return `PERMISSION_DENIED`.
4. **Shadow/Ghost Field Injection (`CREATE /users/uidA` with `isAdmin: true`)**: Extra key not in `hasOnly` -> MUST return `PERMISSION_DENIED`.
5. **Identity Spoofing (`CREATE /users/uidA/progress/main` with `ownerId: "uidB"`)**: `ownerId != request.auth.uid` -> MUST return `PERMISSION_DENIED`.
6. **Orphaned Progress Write (`CREATE /users/uidA/progress/main` without parent `/users/uidA`)**: Master Gate `exists()` fails -> MUST return `PERMISSION_DENIED`.
7. **ID Poisoning (`CREATE /users/uidA/progress/invalid$id` or >128 chars)**: Fails `isValidId()` / `progressId == 'main'` -> MUST return `PERMISSION_DENIED`.
8. **Client Timestamp Forgery (`CREATE /users/uidA` with client-supplied `createdAt`)**: Fails `createdAt == request.time` -> MUST return `PERMISSION_DENIED`.
9. **Immutable Field Tampering (`UPDATE /users/uidA/progress/main` modifying `createdAt`, `ownerId`, or `version`)**: Fails `affectedKeys().hasOnly(...)` & immutability -> MUST return `PERMISSION_DENIED`.
10. **Value Poisoning (`UPDATE /users/uidA` with `displayName: "A".repeat(61)` or `avatarColor: "red"`, or `UPDATE /users/uidA/progress/main` with oversized `examGoal.examDate` / invalid `reminder.time`)**: Fails field bounds/regex -> MUST return `PERMISSION_DENIED`.
11. **Array Flooding / Deep Type Poisoning (`UPDATE /users/uidA/progress/main` with `masteredKanji: ['k1', 12345, 'k2']`, `['k1', '', 'k2']`, or `2,001` items)**: Fails all-element `isStringListBounded()` -> MUST return `PERMISSION_DENIED`.
12. **Collection Enumeration (`LIST /users` or `LIST /users/uidA/progress`)**: Blanket list forbidden -> MUST return `PERMISSION_DENIED`.
