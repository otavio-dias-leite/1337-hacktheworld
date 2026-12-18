# Security Specification — 1337: Hack The World

## 1. Data Invariants
1. **Owner Isolation (`/players/{playerId}` & `/playerSecrets/{playerId}`)**: Only the authenticated, email-verified user whose `request.auth.uid == playerId` may create or modify their own profile or read/write their private `playerSecrets` document. Public profiles never store PII (no email, phone, address).
2. **Bounded Arrays**: `roomItems` on `/players/{playerId}` is strictly capped at `<= 20` items and checked for string elements.
3. **Master Gate on Mission Participants**: A participant record under `/missions/{missionId}/participants/{participantId}` can only be created when the parent `/missions/{missionId}` exists and is not `completed`, and `participantId == request.auth.uid`.
4. **Terminal State Lock on Missions**: Once `/missions/{missionId}.status == 'completed'`, no further updates are permitted.
5. **Immutable Identity & Timestamps**: `uid`, `creatorId`, `senderId`, `visitorId`, and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
6. **Verified Public List Queries**: Every `allow list` explicitly evaluates `resource.data.isPublic == true` or `resource.data.uid == request.auth.uid` — never blanket `allow list: if isSignedIn()`.

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Player Create**: `{ uid: "other_user", handle: "Fake", ... }` -> DENIED (`uid != request.auth.uid`).
2. **Shadow Field Injection on Player Update**: `{ credits: 999999, isAdmin: true, updatedAt: SERVER_TIME }` -> DENIED (`hasOnly` rejects `isAdmin`).
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creating `/players/{uid}` -> DENIED.
4. **PII / Secret Snooping**: Non-owner attempting `get` on `/playerSecrets/victim_uid` -> DENIED.
5. **Oversized Room Inventory (Denial of Wallet)**: `roomItems` array with 25 elements -> DENIED (`size() <= 20`).
6. **ID Poisoning**: Creating `/missions/` with a 200-character or special-char document ID `../../hack` -> DENIED (`isValidId`).
7. **Forged Client Timestamp**: Creating `/chatMessages/{id}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> DENIED.
8. **Mutating Completed Mission (Terminal State Bypass)**: Updating `progressCount` on a mission where `existing().status == 'completed'` -> DENIED.
9. **Value Poisoning on Mission Update**: Updating `progressCount: "hacked"` (string instead of number) -> DENIED (`isValidMission`).
10. **Orphaned Mission Participant**: Creating `/missions/nonexistent_id/participants/{uid}` -> DENIED (`exists` check on parent mission).
11. **Chat Impersonation**: Creating `/chatMessages/{id}` with `senderId: "someone_else"` -> DENIED.
12. **Orphaned Guestbook Entry**: Creating `/roomGuestbook/{id}` with `roomOwnerId: "nonexistent_player"` -> DENIED (`exists` check on `/players/{roomOwnerId}`).
