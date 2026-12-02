# JobsGhar Security Specification (Phase 0)

## 1. Data Invariants
1. Visitors (unauthenticated or non-admin users) can ONLY read `jobs` and `tenders` documents where `status == "published"`. Any `get` or `list` query attempting to access `pending` or `closed` records without verified admin privileges is denied.
2. Document IDs (`jobId`, `tenderId`, `logoId`, `contactId`, `adminId`) must be 3–160 characters matching `^[a-zA-Z0-9_-]+$`. Public job submissions, linked `submissionContacts`, and linked public `logos` MUST use random non-guessable document IDs of 20–160 characters.
3. Public visitors may CREATE only:
   - A `jobs/{jobId}` record with `status == "pending"`, `featured == false`, `authorId == "public"`, `submittedVia == "public-form"`, valid category and Nepal district (77 allowed districts), `description` 20–5000 chars, valid `applyEmail`, `deadline` strictly in the future and at most 90 days ahead, `createdAt == request.time`, `updatedAt == request.time`, and an atomic matching `submissionContacts/{jobId}` document.
   - A write-only `submissionContacts/{contactId}` document containing private employer verification details (`jobId == contactId`, `company`, `contactEmail`, `contactPhone`, `authorId == "public"`, `submittedAt == request.time`), atomically linked to a `pending` job via `existsAfter`/`getAfter`. Visitors can NEVER read, list, update, or delete `submissionContacts`.
   - An optional `logos/{logoId}` document (`authorId == "public"`, `sizeBytes <= 30720`, valid `dataUrl` image data URL and base64 payload, `jobId` matching an atomic `pending` job whose `logoUrl == "/logo/" + logoId`).
4. Only verified admins (`email_verified == true` and either bootstrapped admin email `b.chataut@gmail.com` or `/admins/{uid}` document) may read `pending`/`closed` jobs, read or delete `submissionContacts`, update or publish/approve listings (`status`, `publishedAt`, `featured`), or delete records.
5. Optional `logoUrl` on `jobs` must match `^/logo/[a-zA-Z0-9_-]+$` (or `^https?://.+` for admin-created/edited jobs). Public job submissions may only reference uploaded `/logo/<id>` assets created atomically with the job.
6. `authorId`, `createdAt`, and `submittedVia` are immutable after creation; `submissionContacts` cannot be updated after creation (`allow update: if false`).
7. No client may create, update, or delete `/admins/{adminId}` documents to prevent privilege escalation.

## 2. Adversarial Payloads (Dirty Dozen + Public Submission Hardening)
1. **Direct Published Job Creation**: Visitor tries to `create` `/jobs/rand-id...` with `status: "published"` or `featured: true`. Expected: `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: User with `email: "b.chataut@gmail.com"` and `email_verified: false` attempts to `create` or `update` a job. Expected: `PERMISSION_DENIED`.
3. **Pending Job Read Leak**: Visitor calls `get` or `list` on `/jobs/{jobId}` where `status == "pending"`. Expected: `PERMISSION_DENIED`.
4. **Private Contact Read/Scrape Leak**: Visitor or non-admin calls `get` or `list` on `/submissionContacts`. Expected: `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Submitter or admin sends valid payload plus extra field `isVerified: true`. Expected: `PERMISSION_DENIED` (`hasOnly` rejects).
6. **Guessable Public ID / ID Poisoning**: Visitor tries to create `/jobs/my-job-1` (< 20 chars) or `/jobs/invalid..slug!@#`. Expected: `PERMISSION_DENIED`.
7. **Denial of Wallet String Bomb**: Submitter sends `description` > 5000 characters. Expected: `PERMISSION_DENIED`.
8. **Invalid Category or District**: Submitter sends `category: "Crypto"` or `location: "UnknownCity"` outside Nepal's 77 districts. Expected: `PERMISSION_DENIED`.
9. **Deadline Out of Range**: Submitter sends a past `deadline` or a `deadline` > 90 days in the future. Expected: `PERMISSION_DENIED`.
10. **Orphan Job or Orphan Contact Write**: Visitor attempts to create `/jobs/{id}` without `/submissionContacts/{id}`, or `/submissionContacts/{id}` without a `pending` `/jobs/{id}`. Expected: `PERMISSION_DENIED`.
11. **Visitor Update/Delete Tampering**: Visitor attempts to `update` or `delete` their submitted pending job or `submissionContacts`. Expected: `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Authenticated non-admin attempts to write `/admins/{theirUid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
13. **Unsafe Job logoUrl Scheme**: Submitter sends `logoUrl: "javascript:alert(1)"` or external URL on public submit. Expected: `PERMISSION_DENIED`.
14. **Unlinked Public Logo Upload**: Visitor attempts to `create` `/logos/{id}` without linking it to an atomic `pending` job. Expected: `PERMISSION_DENIED`.
15. **Oversized Logo Bomb (>30 KB)**: Submitter or admin attempts to `create` `/logos/{id}` with `sizeBytes: 50000` or invalid non-image `dataUrl`. Expected: `PERMISSION_DENIED`.
16. **Invalid Logo MIME Type**: Submitter or admin attempts to `create` `/logos/{id}` with `contentType: "image/svg+xml"`. Expected: `PERMISSION_DENIED`.
17. **Identity Spoofing on Public Create**: Visitor sets `authorId` to an admin UID instead of `"public"`. Expected: `PERMISSION_DENIED`.
18. **Immortal Field / Timestamp Forgery**: Submitter backdates `createdAt`, or admin mutates `createdAt` or `authorId` on update. Expected: `PERMISSION_DENIED`.
