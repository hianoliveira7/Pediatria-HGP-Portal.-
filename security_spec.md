# Security Specification — Portal UTI Pediátrica HGP (Firestore)

## 1. Data Invariants

1. **Email Verification & Identity Integrity**: Every read or write (except `/test/connection`) requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Admin Bootstrap & Privilege Protection**:
   - Only `hianoliveiraft@gmail.com` (with `email_verified == true`) may bootstrap or self-upgrade to `role == 'admin'` and `is_approved == true`.
   - Non-admin users submitting `/profiles/{uid}` during access request creation MUST only set `role == 'user'`, `is_approved == false`, `id == request.auth.uid`, and `uid == request.auth.uid`.
   - Non-admin users can never mutate `role`, `is_approved`, `uid`, `id`, or `created_at` on `/profiles/{uid}`.
3. **PII Isolation (Split Collection)**:
   - `/profiles/{uid}` holds PII (`email`, `phone`, `birth_date`, `emergency_contact`) and is strictly readable only by the profile owner (`request.auth.uid == uid`) or an Admin.
   - `/team_directory/{uid}` holds strictly non-PII collaboration metadata (`id`, `full_name`, `role`, `is_approved`, `avatar_url`, `professional_register`, `specialty`, `status`, `status_updated_at`, `last_seen_at`, `updated_at`). Unapproved users never appear in directory list queries.
4. **Approved-Clinician Gate**:
   - All clinical data (`/admissions`, `/evolutions`, `/roster`, `/user_tasks`, `/chat_messages`, `/private_messages`, `/icu_care_units`, `/icu_indicator_permissions`, `/icu_indicator_shifts`, `/icu_indicator_audit_logs`) requires `isApproved()`.
5. **Relational Integrity**:
   - Every `/evolutions/{evolutionId}` creation MUST verify that `/admissions/$(incoming().admission_id)` exists (`exists(...)`) and `admission_id` is immutable thereafter.
   - Every `/icu_indicator_shifts/{shiftId}` creation MUST verify that `/icu_care_units/$(incoming().unit_id)` exists (`exists(...)`) and `professional_id == request.auth.uid` (unless Admin).
   - Every `/uploaded_files/{fileId}/chunks/{chunkId}` write MUST verify the parent `/uploaded_files/{fileId}` exists (`get(...)`) and respects owner/admin gates.
6. **Direct Messaging & Pendency Privacy**:
   - `/private_messages` `read` (`get` and `list`) is strictly limited to `sender_id == request.auth.uid || recipient_id == request.auth.uid`. Creation requires `sender_id == request.auth.uid`.
   - `/user_tasks` `read` (`get` and `list`) is strictly limited to `recipient_id == request.auth.uid || sender_id == request.auth.uid || isAdmin()`. Non-sender recipients may ONLY update `is_read` and `updated_at`.
7. **Admin-Only Catalogs & Audit Immutability**:
   - `/announcements`, `/documents`, `/staff_catalog`, `/conducts`, `/goals`, `/sheet_config`, `/icu_care_units`, `/icu_indicator_permissions`, and `/password_reset_requests` mutations are restricted to `isAdmin()`.
   - `/icu_indicator_audit_logs` is append-only (`create` by approved actors with `actor_id == request.auth.uid`, never `update` or `delete` by non-admins).
8. **Temporal & Structural Integrity**:
   - Strict `hasAll` / `hasOnly` key allowlists on every entity, bounded string `.size()` and array `.size()` limits, path ID regex guards (`^[a-zA-Z0-9_\-]+$`), and `request.time` enforcement on server timestamps (`created_at`, `updated_at`, `server_created_at`, `last_seen_at`, `status_updated_at`).

---

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Self-Promotion on Profile Registration**: Unprivileged user creates `/profiles/{uid}` with `role: 'admin', is_approved: true`.
2. **Privilege Escalation via Profile Update**: Existing user updates `/profiles/{uid}` changing `is_approved: true` or `role: 'admin'`.
3. **Unverified Email Spoofing**: Request with `email: 'hianoliveiraft@gmail.com'` and `email_verified: false` tries to read/write `/profiles/{uid}`.
4. **PII Blanket Read / Scraping**: Approved non-admin user tries `get(/profiles/{otherUid})` or `list(/profiles)` to harvest team emails/phones.
5. **Shadow Field Injection on Admission**: Approved user writes `/admissions/{id}` with extra ghost field `isVerified: true`.
6. **Orphaned Evolution Write**: Approved user creates `/evolutions/{id}` referencing a non-existent `admission_id: 'nonexistent-admission'`.
7. **Private Message Eavesdropping (`list` & `get`)**: Approved user queries `/private_messages` without filtering or filtering for another user's conversation.
8. **Chat Author Spoofing**: Approved user creates `/chat_messages/{id}` with `sender_id: 'another-user-uid'`.
9. **Non-Admin Document/Announcement Creation**: Regular user attempts to create `/announcements/{id}` or `/documents/{id}`.
10. **Task Tampering by Recipient**: Recipient of a pendency in `/user_tasks/{id}` tries to rewrite `message` instead of only marking `is_read: true`.
11. **Approved Indicator Shift Overwrite**: Physiotherapist updates an `APROVADO` document in `/icu_indicator_shifts/{id}` directly.
12. **Resource / ID Poisoning**: User attempts write at `/admissions/{200-char-invalid-id}` or inserts a `patient_name` exceeding max length or timestamp forged in the past on `server_created_at`.
