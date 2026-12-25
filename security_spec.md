# Kas Workers — Security Specification

## 1. Data Invariants
1. A worker profile (`workers/{workerId}`) may only be created by the verified authenticated user matching `workerId`, contains no privilege/role fields, and its PII (`email`, `phone`) is readable only by the owner or verified Kas Market Admin (`kasahungudisa12@gmail.com` or doc in `/admins/{uid}`).
2. Assigned jobs (`jobs/{jobId}`) can only be created, deleted, or cancelled by Admin, and `workerId` must reference an existing worker document. Workers can only read/list their own jobs and transition status (`assigned -> in_progress -> completed`) or update `workerNote`.
3. Once a job reaches `completed` or `cancelled`, workers cannot modify it further (Admin override allowed).
4. Work logs (`workLogs/{logId}`) can only be created by the owning worker with `status: 'pending'` and `adminNote: ''`. Workers can edit or delete only their own `pending` logs. Only Admin can transition status to `approved` or `rejected` or edit `adminNote`.
5. Payments (`payments/{paymentId}`) can only be created, updated, or deleted by Admin, and `workerId` must reference an existing worker document. Workers can only read/list their own payment history.
6. Every timestamp (`createdAt`, `updatedAt`, `lastStatusChangeAt`) must equal `request.time` on write, and `createdAt`, `workerId`, `jobId`, `logId`, `paymentId`, `createdBy`, and `recordedBy` are immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Spoof**: Token has `email: "kasahungudisa12@gmail.com"` with `email_verified: false` reading `/workers`. -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role**: Worker creates `/workers/{uid}` with shadow field `isAdmin: true`. -> `PERMISSION_DENIED`.
3. **Cross-Worker PII Read**: Worker A reads `/workers/{workerB}`. -> `PERMISSION_DENIED`.
4. **Blanket List Query**: Worker A queries `/jobs` without `where('workerId', '==', uid)`. -> `PERMISSION_DENIED`.
5. **Poisoned Document ID**: Creating `/workLogs/{1500_char_id}` or `/workLogs/bad$id`. -> `PERMISSION_DENIED`.
6. **Self-Approved Work Log**: Worker creates `/workLogs/{id}` with `status: "approved"`. -> `PERMISSION_DENIED`.
7. **Post-Approval Tampering**: Worker updates `requestedAmountEtb` on an `approved` work log. -> `PERMISSION_DENIED`.
8. **Fake Payment Creation**: Worker creates `/payments/{id}` claiming `amountEtb: 50000`. -> `PERMISSION_DENIED`.
9. **Job Payout Inflation**: Worker updates `payoutEtb` on an assigned job. -> `PERMISSION_DENIED`.
10. **Terminal Job Reopen**: Worker changes a `completed` job back to `assigned`. -> `PERMISSION_DENIED`.
11. **Backdated Timestamp**: Worker creates `/workLogs/{id}` with client `createdAt` instead of `serverTimestamp()`. -> `PERMISSION_DENIED`.
12. **Orphaned Job Creation**: Admin creates `/jobs/{id}` with non-existent `workerId`. -> `PERMISSION_DENIED`.
