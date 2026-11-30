# LORSTREAM PRO STUDIO — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Master Creator Override**: Only verified `talangkamagalingmanghila@gmail.com` (`email_verified == true`) holds permanent Master Creator privileges, including resetting or transferring `primaryOwnerUid` (Slot #0).
2. **Auto-Claim Primary Owner (Slot #0)**: A non-master verified user may claim `primaryOwnerUid` ONLY when `existing().primaryOwnerUid == ""` and ONLY by setting `primaryOwnerUid == request.auth.uid`.
3. **Owner Branding Boundary**: Only Master Creator or Primary Owner may modify `studioName`, `theme`, `marqueeEnabled`, `marqueeText`, `activeMusicTitle`, `activeMusicPlaying`, `vdoRoomId`, or `teamInvites`. Trusted Members cannot touch studio branding.
4. **3-Member Hard Cap & PII Isolation**: `/studios/{studioId}/teamInvites/{inviteId}` accepts ONLY document IDs `slot_1`, `slot_2`, `slot_3`. Reads are strictly isolated to Master Creator, Primary Owner, or the matching verified invited email.
5. **Backstage Open-Cam Gate**: A participant cannot be moved to `location: "stage"` (`slotIndex: 1..3`) unless their `camOn == true` (verified open webcam) AND the actor is Master Creator, Primary Owner, or Trusted Member.
6. **Private Host/Co-Host Chat Isolation**: Viewers cannot read or write `/studios/{studioId}/privateChat/{msgId}`.
7. **DJ Soundboard Gate**: Only Master Creator, Primary Owner, or Trusted Members may dispatch `eventType == "sfx"` to `/studios/{studioId}/stageEvents/{eventId}`.
8. **Zero Shadow Fields & Strict Timestamps**: Every document creation and update enforces exact allowed key sets (`hasOnly`), string length bounds, ID regex guards, and server timestamp integrity (`request.time`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Unverified Email Spoofing Master**: Auth token has `email: "talangkamagalingmanghila@gmail.com"` but `email_verified: false` attempting to reset `primaryOwnerUid`.
2. **Primary Owner Hijack**: Non-master user attempting to overwrite non-empty `primaryOwnerUid` on `/studios/main`.
3. **Trusted Member Branding Escalation**: Invited Trusted Member attempting to update `theme` to `"golden-vip"` or `studioName` on `/studios/main`.
4. **Viewer Soundboard Abuse**: Viewer attempting to create a `stageEvents` doc with `eventType: "sfx"`, `payload: "airhorn"`.
5. **Backstage Open-Cam Gate Bypass**: Owner or Member attempting to move a participant with `camOn: false` from `backstage` to `stage`.
6. **4th Team Invite Overflow**: Owner attempting to create `/studios/main/teamInvites/slot_4`.
7. **PII Leak Attempt**: Viewer attempting `get` or `list` on `/studios/main/teamInvites/slot_1` belonging to another email.
8. **Private Chat Eavesdropping**: Viewer attempting `list` or `create` on `/studios/main/privateChat`.
9. **Shadow Field Injection**: Owner updating `/studios/main` with an extra undeclared field `isAdmin: true`.
10. **Identity Spoofing in Public Chat**: Signed-in user creating a `publicChat` doc with `authorUid` set to another user's UID or `authorBadge: "Host"` when they are a Viewer.
11. **Oversized ID / Resource Poisoning**: Attempting to write to `/studios/main/publicChat/` with a 200-char document ID or a 2000-char `text` field.
12. **Client-Forged Timestamp**: Creating a `publicChat` or `stageEvents` doc with a past/future client timestamp instead of `request.time`.
