# MATHS VERSE Security Specification

## 1. Data Invariants
1. **PII Isolation**: Private user records (`/users/{userId}`) contain `email` and are readable only by the owning user (`request.auth.uid == userId`), verified Teachers, or verified Admins. Public leaderboard rows (`/leaderboard/{userId}`) store zero PII.
2. **No Self-Assigned Roles**: New users registering `/users/{userId}` can only create `role == 'student'` unless they are the verified bootstrap admin (`kj74647688@gmail.com` with `email_verified == true`) or hold a trusted `/admins/{uid}` record. Users cannot escalate `role` or `uid` via updates.
3. **Path Variable Hardening**: Every document ID (`userId`, `carId`, `notificationId`, `assignmentId`, `adminId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
4. **Master Gate & Parent Existence**: Subcollections under `/users/{userId}/cars/{carId}`, `/assemblies/{carId}`, and `/notifications/{notificationId}` verify `exists(/databases/$(database)/documents/users/$(userId))` and strict ownership (`userId == request.auth.uid && incoming().ownerUid == request.auth.uid` or `incoming().uid == request.auth.uid`).
5. **Bounded Arrays & Strict Keys**: User arrays (`completedLevelIds`, `completedMissions`, `unlockedRewards`) are strictly bounded (`<= 100` items), and every create enforces `keys().hasAll(...) && keys().hasOnly(...)` while every update uses action branches with `diff(existing()).affectedKeys().hasOnly(...)`.
6. **Temporal Integrity**: All `createdAt` / `updatedAt` timestamps on create/update must equal `request.time`.
7. **Terminal State Locking**: Archived teacher assignments (`existing().status == 'archived'`) cannot be modified by non-admins.
8. **Secure List Queries**: List queries on `/users` are restricted to verified teachers/admins (`isTeacherOrAdmin()`); list queries on `/users/{userId}/cars`, `/assemblies`, `/notifications` require matching owner/admin; `/leaderboard` and `/assignments` are readable by verified signed-in academy users.

## 2. The "Dirty Dozen" Payloads (Expected `PERMISSION_DENIED`)
1. **Shadow Field Injection on User Create**: Creating `/users/u1` with `{ ..., isVerifiedAdmin: true }`.
2. **Self-Assigned Admin Role**: Creating `/users/u1` as non-admin with `{ ..., role: 'admin' }`.
3. **Role Escalation Update**: Updating `/users/u1` from `role: 'student'` to `role: 'teacher'` as student `u1`.
4. **Cross-User Profile PII Read**: Reading `/users/u2` as student `u1`.
5. **Unverified Email Spoof**: Writing `/users/admin1` with admin email when `email_verified == false`.
6. **ID Poisoning Attack**: Writing `/users/u1/cars/${'x'.repeat(200)}` (exceeds 128-char ID guard).
7. **Orphaned Subcollection Write**: Creating `/users/ghostUser/cars/c1` where `/users/ghostUser` does not exist.
8. **Spoofed Leaderboard Entry**: Writing `/leaderboard/u2` while signed in as `u1`.
9. **Student Creating Teacher Assignment**: Creating `/assignments/a1` as `role: 'student'`.
10. **Terminal State Bypass**: Updating an `archived` assignment `/assignments/a1` as non-admin.
11. **Forged Timestamp Attack**: Writing `updatedAt: new Date(0)` instead of `serverTimestamp()`.
12. **Unbounded Array Exhaustion**: Updating `completedLevelIds` on `/users/u1` with 150 fake entries.
