# Security Spec — AI Motion Studio

## 1. Data Invariants
1. Every document in `users/{userId}` can only be read by its owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`). PII (`email`) is strictly isolated.
2. On user profile creation, non-admin users MUST have `role == 'user'`, `plan == 'free_trial'`, and `credits <= 100`. Self-elevation to `admin` or `super_admin` is denied.
3. Every `projects/{projectId}` document belongs strictly to `ownerId == request.auth.uid`. `ownerId` and `createdAt` are immutable after creation.
4. Every `projects/{projectId}/scenes/{sceneId}` document requires its parent project to exist AND belong to `request.auth.uid` (Master Gate relational sync).
5. Every `renders/{renderId}` document requires `projectId` to exist AND belong to `request.auth.uid`.
6. Every `list` query explicitly enforces `resource.data.ownerId == request.auth.uid` (or `isAdmin()`), never delegating filtering to the client.
7. All document IDs match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` characters.
8. All timestamps (`createdAt`, `updatedAt`) strictly validate `== request.time`.
9. Every `create` validates exact required and allowed keys (`hasAll` + `hasOnly`). Every `update` wraps the entire condition in `isValid[Entity]()` and restricts mutable fields with `affectedKeys().hasOnly(...)`.
10. Every `admin` check requires `request.auth.token.email_verified == true`.

## 2. Dirty Dozen Adversarial Payloads
1. **Role Escalation Create**: User creates `/users/{uid}` with `role: "super_admin"`. -> DENIED.
2. **Credit Inflation Update**: User updates `/users/{uid}` with `credits: 999999`. -> DENIED.
3. **Unverified Admin Email Spoof**: Token has `email: "wahyudidinar7@gmail.com"`, `email_verified: false` reading `/adminConfig/global`. -> DENIED.
4. **Shadow Field Injection**: Create `/projects/p1` with extra key `isApproved: true`. -> DENIED.
5. **Cross-User Project Read**: User A reads `/projects/p_user_b`. -> DENIED.
6. **Blanket List Query**: User A lists `/projects` without `where("ownerId", "==", uid)`. -> DENIED.
7. **Orphan Scene Creation**: Create `/projects/nonexistent/scenes/s1`. -> DENIED.
8. **Cross-Tenant Scene Creation**: User A writes scene under User B's `/projects/p_b/scenes/s1`. -> DENIED.
9. **Owner Transfer Update**: Update `/projects/p1` changing `ownerId` to another UID. -> DENIED.
10. **ID Poisoning**: Create `/projects/` with 200-char ID or invalid chars `../../x`. -> DENIED.
11. **Timestamp Forgery**: Create `/renders/r1` with client-supplied past `createdAt`. -> DENIED.
12. **Terminal Render Tampering**: Update `/renders/r1` after status is `completed`. -> DENIED.
