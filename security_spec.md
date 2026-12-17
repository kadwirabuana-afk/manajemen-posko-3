# Security Specification — PoskoLalin Dishub Provinsi Banten

## 1. Data Invariants
1. **Strict Two-Role Boundary (Admin vs Petugas)**: Only verified Admins (`isAdmin()`) can create/edit/delete operations (`/operations`), place or modify Pos Pam locations (`/poskos`), and manage Pos Pam officer assignments (`/poskoAssignments`). Non-admin officers (`role == 'petugas'`) cannot self-escalate `role` or `dutyCategory` to `'Koordinator Admin'`.
2. **Relational Integrity on Pos Pam & Officer Assignments**: Every Posko (`/poskos/{poskoId}`) must reference an existing `/operations/{operationId}`, and every officer assignment (`/poskoAssignments/{assignmentId}`) must reference both an existing `/operations/{operationId}` and `/poskos/{poskoId}`.
3. **Daily Passenger Mathematical Integrity**: In `/passengerLogs/{logId}`, `totalPassengers` MUST equal `arrivals + departures`, with non-negative bounded numbers (including optional `vehiclesIn`, `vehiclesOut`, `asdpRoda2`, `asdpRoda4`), valid `hubType` (`Stasiun`, `Terminal`, `Pelabuhan`, `Bandara`, `Toll`), valid parent `operationId` and `poskoId`, and server timestamps (`request.time`).
4. **Geotag Attendance Integrity**: Every `/attendances/{attendanceId}` must reference valid parent `/operations/{operationId}` and `/poskos/{poskoId}`, enforce bounded `photoDataUrl` (`<= 250000`), and lock updates once `dutyStatus == 'Selesai Tugas'` (except Admin override).
5. **PII Isolation & Query Trust**: Email and phone remain isolated in `/users/{uid}/private/info`. Every `allow list` rule enforces `resource.data` predicates directly with zero `get()` or `exists()` lookups.
6. **Posko Traffic Chat Integrity**: Every `/poskoChats/{chatId}` message must reference an existing `/operations/{operationId}` and matching `/poskos/{poskoId}`, validate `condition` enum, bounded `message` (`<= 400`), optional bounded attachment preview (`<= 220000`) / `https://` `driveFileUrl`, bind `senderUid == request.auth.uid`, restrict updates strictly to `['driveFileUrl', 'driveFileId']` by Admin or original sender, restrict deletion to Admin or the original sender, and deny creation from unverified users or `'Petugas Luar Dishub'` external accounts.
7. **First-Login NIP Verification & Petugas Luar Dishub Scoping**: New non-admin Google accounts initialize with `dutyCategory == 'Menunggu Penetapan'`, `identitySubmitted: false`, and `profileCompleted != true`. Accounts matching a valid ASN Dishub Banten Name + NIP (`nrp.size() >= 8`, `employmentType == 'dishub_banten'`) may transition once to `'Pengatur Lalu Lintas'` or `'Pendataan Penumpang'`, whereas external/unmatched accounts remain `'Menunggu Penetapan'` until Admin assigns a role. Accounts assigned `'Petugas Luar Dishub'` are restricted to Attendance, Activity Photo, Passenger Data Input, and Recap Views only.
8. **Admin-Managed Employee Directory (`/dishubEmployees/{employeeId}`)**: Only verified Admins (`isAdmin()`) can create, update, or delete custom Dishub employee entries (`name`, `nip`, `isActive`). Verified signed-in users may read active employee records (`resource.data.isActive == true`) strictly for identity auto-verification and assignment pickers.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Non-admin Pos Pam creation**: Petugas attempts `setDoc('/poskos/pos_hack', ...)` -> Denied by `isAdmin()`.
2. **Non-admin Officer Assignment**: Petugas attempts `setDoc('/poskoAssignments/asg_hack', ...)` -> Denied by `isAdmin()`.
3. **Role Self-Escalation**: Petugas sets `role: 'komandan'` or `dutyCategory: 'Koordinator Admin'` on `/users/{uid}` -> Denied.
4. **Tampered Passenger Total**: Petugas creates `/passengerLogs/log_1` with `arrivals: 100, departures: 50, totalPassengers: 999` -> Denied by `totalPassengers == arrivals + departures`.
5. **Invalid Transport Hub Enum**: Petugas creates `/passengerLogs/log_2` with `hubType: 'Halte'` -> Denied by `isValidHubType`.
6. **Orphaned Passenger Log**: Petugas creates `/passengerLogs/log_3` with non-existent `poskoId` -> Denied by `exists(/poskos/...)`.
7. **Shadow Field Injection on Passenger Log**: Payload includes `isVerifiedByAdmin: true` -> Denied by `hasOnly(...)`.
8. **Recorder Spoofing on Passenger Log**: Petugas sets `recordedByUid` to another user's UID -> Denied by `recordedByUid == request.auth.uid`.
9. **Client-Forged Timestamp**: Payload sets `createdAt` to client date instead of `serverTimestamp()` -> Denied by `createdAt == request.time`.
10. **PII Cross-Read**: Petugas calls `getDoc('/users/otherUid/private/info')` -> Denied by `isOwner(userId) || isAdmin()`.
11. **Oversized Geotag Photo**: Attendance payload sends `photoDataUrl` > 250,000 chars -> Denied by `photoDataUrl.size() <= 250000`.
12. **Terminal State Bypass on Attendance**: Petugas updates `notes` after `dutyStatus == 'Selesai Tugas'` -> Denied.
13. **Posko Chat Sender Spoofing**: Petugas sets `senderUid` to another user's UID on `/poskoChats/chat_spoof` -> Denied by `senderUid == request.auth.uid`.
14. **Orphaned or Invalid Posko Chat Condition**: Petugas creates `/poskoChats/chat_bad` with non-existent `poskoId` or invalid `condition` -> Denied by `exists(/poskos/...)` and `isValidTrafficCondition`.
15. **Unverified Profile Bypass**: User with `dutyCategory == 'Menunggu Penetapan'` attempts to set `profileCompleted: true` before verification -> Denied.
16. **Empty-NIP Auto-Approval Bypass**: User with `dutyCategory == 'Menunggu Penetapan'` attempts to self-assign `'Pengatur Lalu Lintas'` with empty/short `nrp` -> Denied by `nrp.size() >= 8`.
17. **Self-Escalation to Petugas Luar Dishub or Koordinator Admin**: Non-admin attempts to self-assign `'Petugas Luar Dishub'` or `'Koordinator Admin'` during first-login identity check -> Denied.
18. **External Officer Posko Chat Creation**: User with `dutyCategory == 'Petugas Luar Dishub'` attempts to create `/poskoChats/chat_ext` -> Denied.
19. **Unsafe Chat Drive URL Scheme**: Payload supplies `javascript:` or `http://` in `driveFileUrl` on `/poskoChats/chat_badurl` -> Denied by `^https://.*` check.
20. **Oversized Chat Attachment Preview**: Payload sends `attachmentDataUrl` > 220,000 chars on `/poskoChats/chat_bigimg` -> Denied by `attachmentDataUrl.size() <= 220000`.
21. **Tampering Chat Text on Update**: Petugas updates `message` or `senderUid` on `/poskoChats/chat_1` -> Denied by `affectedKeys().hasOnly(['driveFileUrl', 'driveFileId'])`.
22. **Non-admin Employee Directory Creation**: Petugas attempts `setDoc('/dishubEmployees/emp_hack', ...)` -> Denied by `isAdmin()`.



