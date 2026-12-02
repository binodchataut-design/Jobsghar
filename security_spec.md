# JobsGhar Security Specification (Phase 0)

## 1. Data Invariants
1. Visitors (unauthenticated or non-admin users) can ONLY read `jobs` and `tenders` documents where `status == "published"`. Any `get` or `list` query attempting to access `pending` or `closed` records without verified admin privileges is denied.
2. Document IDs (`jobId`, `tenderId`, `logoId`, `adminId`) must be 3–160 characters matching `^[a-zA-Z0-9_-]+$`.
3. Every write to `jobs`, `tenders`, or `logos` requires a verified admin (`email_verified == true` and either bootstrapped admin email `b.chataut@gmail.com` or `/admins/{uid}` document), strict key allowlisting (`hasAll` + `hasOnly`), bounded string lengths, bounded array lengths, valid enum values, and server-side timestamps (`createdAt == request.time`, `updatedAt == request.time`).
4. Optional `logoUrl` on `jobs` must be 6–500 characters matching either `^/logo/[a-zA-Z0-9_-]+$` or `^https?://.+`. Unsafe URI schemes (`javascript:`, `data:`) are rejected.
5. Company logos stored in `/logos/{logoId}` are publicly readable by exact document ID (`allow get`), listable only by verified admins, strictly limited to `image/webp`, `image/png`, or `image/jpeg`, with `sizeBytes` between 1 and 30720 bytes (30 KB) and `dataBase64` at most 45000 characters.
6. `authorId` and `createdAt` are immutable after creation (`incoming().authorId == existing().authorId`, `incoming().createdAt == existing().createdAt`).
7. No client may create, update, or delete `/admins/{adminId}` documents to prevent privilege escalation.

## 2. Adversarial Payloads (Dirty Dozen + Logo Extensions)
1. **Unauthenticated Job Creation**: Unauthenticated user tries to `create` `/jobs/fake-job-1`. Expected: `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: User with `email: "b.chataut@gmail.com"` and `email_verified: false` attempts to `create` a job. Expected: `PERMISSION_DENIED`.
3. **Draft / Pending Job Read Leak**: Visitor calls `get` on `/jobs/pending-job-1` where `status == "pending"`. Expected: `PERMISSION_DENIED`.
4. **Closed Tender List Scrape**: Visitor executes unfiltered `list` query on `/tenders` without `.where("status", "==", "published")`. Expected: `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Admin sends valid job payload plus extra field `isVerified: true`. Expected: `PERMISSION_DENIED` (`hasOnly` rejects).
6. **ID Poisoning**: Admin attempts to create `/jobs/invalid..slug!@#` or `/logos/bad..id`. Expected: `PERMISSION_DENIED`.
7. **Denial of Wallet String Bomb**: Admin sends `description` > 5000 characters. Expected: `PERMISSION_DENIED`.
8. **Array Poisoning**: Admin sends `requirements: [123]` (non-string element) or > 25 items. Expected: `PERMISSION_DENIED`.
9. **Identity Spoofing on Create**: Admin attempts to create job or logo with `authorId: "someone-else"`. Expected: `PERMISSION_DENIED`.
10. **Immortal Field Tampering**: Admin attempts to update `createdAt` or `authorId` on an existing job, tender, or logo. Expected: `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: Admin sends a backdated `updatedAt` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Authenticated regular user attempts to write `/admins/{theirUid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
13. **Unsafe Job logoUrl Scheme**: Admin sends `logoUrl: "javascript:alert(1)"` or `data:image/svg+xml,...`. Expected: `PERMISSION_DENIED`.
14. **Unauthenticated Logo Write**: Visitor attempts to `create` `/logos/company-logo-1`. Expected: `PERMISSION_DENIED`.
15. **Oversized Logo Bomb (>30 KB)**: Admin attempts to `create` `/logos/huge-logo` with `sizeBytes: 50000` or `dataBase64` > 45000 chars. Expected: `PERMISSION_DENIED`.
16. **Invalid Logo MIME Type**: Admin attempts to `create` `/logos/svg-logo` with `contentType: "image/svg+xml"`. Expected: `PERMISSION_DENIED`.
