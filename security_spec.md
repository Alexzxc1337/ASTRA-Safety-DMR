# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Strict Ownership (`/workspaces/{userId}`)**: A `WorkspaceState` document at `/workspaces/{userId}` can only be read, created, or updated by the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`. Furthermore, `incoming().ownerId == userId`.
2. **Master Gate Relational Sync (`/workspaces/{userId}/inspectionLogs/{logId}`)**: A `SafetyInspectionLog` document inside `/workspaces/{userId}/inspectionLogs/{logId}` can only be created, read, listed, or deleted if the parent `/workspaces/{userId}` document exists and its `ownerId == request.auth.uid`, and `incoming().ownerId == request.auth.uid`.
3. **Strict Key & Size Enforcement**: Every string field enforces exact `minLength` and `maxLength` bounds matching `firebase-blueprint.json`. No shadow keys (`hasOnly`) or missing keys (`hasAll`) are permitted.
4. **Temporal Integrity**: `updatedAt` on `WorkspaceState` and `createdAt` on `SafetyInspectionLog` must equal `request.time`.

## 2. The "Dirty Dozen" Payloads
1. **Unauthenticated Write**: `auth = null` attempting to write `/workspaces/user1`.
2. **Unverified Email Spoof**: `auth = { uid: 'user1', token: { email_verified: false } }` attempting to create `/workspaces/user1`.
3. **Cross-User Identity Spoofing**: `auth = { uid: 'attacker' }` attempting to write `/workspaces/victim` with `ownerId: 'victim'`.
4. **Shadow Field Injection on Create**: Payload with extra field `isAdmin: true` on `/workspaces/user1`.
5. **Shadow Field Injection on Update**: Update payload modifying an unlisted field `hacked: 'yes'`.
6. **Oversized String DoS**: `dmrReportText` exceeding 20,000 characters.
7. **Invalid Document ID Poisoning**: `logId` containing invalid characters or length > 128.
8. **Forged Client Timestamp**: `updatedAt` set to a static timestamp instead of `request.time`.
9. **Orphaned Subcollection Write**: Creating `/workspaces/user1/inspectionLogs/log1` when `/workspaces/user1` does not exist.
10. **Immutable Field Mutation**: Updating `ownerId` or `createdAt` on an existing document.
11. **Unauthorized List Scraping**: Listing `/workspaces/victim/inspectionLogs` as `attacker`.
12. **Value Type Poisoning**: Sending `totalPresent: "seventeen"` (string instead of number).
