# KiKi Tech Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict User Profile Isolation**: A user profile at `/users/{userId}` contains PII (`email`). Only the authenticated, email-verified user whose `request.auth.uid == userId` may read, create, update, or delete their own profile. Listing `/users` is strictly forbidden.
2. **Document Ownership**: Every document in `/documents/{documentId}` must have `ownerId == request.auth.uid` on creation, `ownerId` is immutable on update, and only the owner can `get`, `list`, `update`, or `delete`.
3. **Processing History Integrity**: Every processing record in `/history/{historyId}` must have `ownerId == request.auth.uid`, valid `toolId`, non-negative byte sizes, terminal `status` in `['completed', 'failed']`, and immutable records once written (read or delete by owner only).
4. **Temporal Integrity**: `createdAt` and `updatedAt` must match `request.time` on creation, and `updatedAt` must match `request.time` on update while `createdAt` remains immutable.
5. **No Shadow Fields or Oversized Payloads**: Every entity checks `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and enforces strict `.size()` bounds on all strings, lists, and document IDs.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating `/documents/doc1` without `request.auth` -> DENIED.
2. **Identity Spoofing**: User A creates `/documents/doc1` with `ownerId: "userB"` -> DENIED.
3. **PII Cross-Read**: User A reads `/users/userB` -> DENIED.
4. **Users Collection Scrape**: User A runs `list` on `/users` -> DENIED.
5. **Shadow Ghost Field**: User A creates `/documents/doc1` with extra field `isAdmin: true` -> DENIED.
6. **Privilege Escalation Update**: User A updates `/users/userA` with `affectedKeys` including `uid` or `role` -> DENIED.
7. **Owner Hijack Update**: User A updates `/documents/doc1` changing `ownerId` to `"userB"` -> DENIED.
8. **ID Poisoning**: Creating `/documents/` with a 300-char invalid ID containing `$` or spaces -> DENIED by `isValidId()`.
9. **Client Timestamp Forgery**: Creating `/documents/doc1` with `createdAt` set to a past client timestamp instead of `serverTimestamp()` -> DENIED.
10. **Unverified Email Write**: Token with `email_verified: false` attempting write -> DENIED.
11. **Unscoped List Query**: User A running `list` on `/documents` without `where('ownerId', '==', uid)` -> DENIED by `resource.data.ownerId == request.auth.uid`.
12. **Type/Size Poisoning**: Updating `title` to a boolean or a 10,000-character string -> DENIED by `isValidSavedDocument()`.
