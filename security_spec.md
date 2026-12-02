# JobsGhar Security Specification (Phase 0)

## 1. Data Invariants
1. Visitors (unauthenticated or non-admin users) can ONLY read `jobs` and `tenders` documents where `status == "published"`. Any `get` or `list` query attempting to access `pending` or `closed` records without verified admin privileges is denied.
2. Document IDs (`jobId`, `tenderId`, `adminId`) must be 3–160 characters matching `^[a-zA-Z0-9_-]+$`.
3. Every write to `jobs` or `tenders` requires a verified admin (`email_verified == true` and either bootstrapped admin email `b.chataut@gmail.com` or `/admins/{uid}` document), strict key allowlisting (`hasAll` + `hasOnly`), bounded string lengths, bounded array lengths, valid enum values, and server-side timestamps (`createdAt == request.time`, `updatedAt == request.time`).
4. `authorId` and `createdAt` are immutable after creation (`incoming().authorId == existing().authorId`, `incoming().createdAt == existing().createdAt`).
5. No client may create, update, or delete `/admins/{adminId}` documents to prevent privilege escalation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Job Creation**: Unauthenticated user tries to `create` `/jobs/fake-job-1`. Expected: `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: User with `email: "b.chataut@gmail.com"` and `email_verified: false` attempts to `create` a job. Expected: `PERMISSION_DENIED`.
3. **Draft / Pending Job Read Leak**: Visitor calls `get` on `/jobs/pending-job-1` where `status == "pending"`. Expected: `PERMISSION_DENIED`.
4. **Closed Tender List Scrape**: Visitor executes unfiltered `list` query on `/tenders` without `.where("status", "==", "published")`. Expected: `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Admin sends valid job payload plus extra field `isVerified: true`. Expected: `PERMISSION_DENIED` (`hasOnly` rejects).
6. **ID Poisoning**: Admin attempts to create `/jobs/invalid..slug!@#` or a 500-char ID. Expected: `PERMISSION_DENIED`.
7. **Denial of Wallet String Bomb**: Admin sends `description` > 5000 characters. Expected: `PERMISSION_DENIED`.
8. **Array Poisoning**: Admin sends `requirements: [123]` (non-string element) or > 25 items. Expected: `PERMISSION_DENIED`.
9. **Identity Spoofing on Create**: Admin attempts to create job with `authorId: "someone-else"`. Expected: `PERMISSION_DENIED`.
10. **Immortal Field Tampering**: Admin attempts to update `createdAt` or `authorId` on an existing job. Expected: `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: Admin sends a backdated `updatedAt` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Authenticated regular user attempts to write `/admins/{theirUid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
