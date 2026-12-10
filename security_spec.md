# Security Specification

## Collections & Access Control

### 1. `/users/{userId}` (Private Cloud Save)
- **Read (`get`)**: Only the authenticated, email-verified owner (`request.auth.uid == userId`).
- **List**: Denied (`allow list: if false`) to prevent user enumeration.
- **Create / Update**: Only the authenticated, email-verified owner. Must match exact schema keys (`hasAll` + `hasOnly`), `uid == request.auth.uid`, valid `selectedVehicle` and `selectedStage` enums, bounded numbers (`coins <= 100_000_000`, `freeParts <= 10_000`), bounded arrays (`<= 10` vehicles/stages, `<= 32` claimed achievements), maps for upgrades/customizations/bestDistances/careerStats, and server timestamp `updatedAt == request.time`.
- **Delete**: Denied from clients to protect progression integrity.
- **PII Isolation**: No email address, phone number, or photo URL is stored in Firestore.

### 2. `/leaderboard/{entryId}` (Public Stage Leaderboard)
- **Read (`get`, `list`)**: Publicly readable so all players can browse stage records without signing in.
- **Create / Update**: Authenticated, email-verified user whose `request.auth.uid` matches `request.resource.data.uid` and whose document ID equals `${stageId}_${uid}` (one deterministic doc per user per stage, preventing leaderboard spam). Validates `stageId`, `vehicleId`, `displayName` (`1..40` chars), `distance` (`0..500_000`), and `updatedAt == request.time`. Updates also enforce invariant `uid`, invariant `stageId`, and monotonic `distance >= resource.data.distance`.
- **Delete**: Owner can remove their own leaderboard entry (`resource.data.uid == request.auth.uid`).

### 3. Default Fallback (`/{document=**}`)
- Explicit deny for all other paths (`allow read, write: if false`).
