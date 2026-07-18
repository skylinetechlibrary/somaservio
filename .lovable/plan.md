
# Teacher Invitation, Employment & Content Ownership System

This is a large architectural change touching the DB schema, RLS, edge functions, school-owner UI, teacher onboarding, upload flows, and public profiles. Proposed in staged milestones so each ships in a reviewable chunk.

## Guiding architecture

- **Teacher = one permanent SOMA KONNECT user account** (row in `auth.users` + `profiles`). Schools never create, own, or reset it.
- **Employment relationship** lives in a new table `school_teacher_employments` (many-to-many teacher ↔ school with status + history).
- **Invitations** live in a new generic `organization_invitations` table (reusable for teachers today; learners/bursars/etc. later).
- **Content ownership split**: every `resources` / `videos` / `school_media` row gets `owner_user_id` (immutable creator) and `published_as` (`user` | `school` | `exam_board` | `provider`) + `published_school_id` (nullable).

## Milestone 1 — Database foundation (this turn)

New tables (all with GRANTs + RLS):

**`organization_invitations`** — reusable invitation pipeline
- `id`, `org_type` ('school' for now), `org_id` (school_id), `role` ('teacher', extensible), `invited_by`, `email`, `phone`, `first_name`, `last_name`, `metadata jsonb` (subjects, department, position, qualification), `token` (secure random, unique), `status` ('pending'|'accepted'|'declined'|'cancelled'|'expired'), `expires_at`, `accepted_by_user_id`, `accepted_at`, timestamps.

**`school_teacher_employments`** — replaces single-school binding
- `id`, `school_id`, `user_id` (auth user), `status` ('pending_invite'|'active'|'suspended'|'transferred'|'left'|'retired'|'declined'), `role_title`, `department`, `subjects text[]`, `qualification`, `started_at`, `ended_at`, `invited_by`, `invitation_id`, timestamps.
- UNIQUE `(school_id, user_id)` only for active/pending rows via partial index (allows re-hire history).

Extend content tables:
- `resources`: add `owner_user_id uuid`, `published_as text default 'user'`, `published_school_id uuid references schools(id)`.
- `videos`: same three columns.
- `school_media`: add `owner_user_id`.
- Backfill: `owner_user_id := existing uploader/user_id`, `published_school_id := existing school_id` where present, else `published_as='user'`.

Helper security-definer function:
- `public.is_active_school_teacher(_user_id uuid, _school_id uuid) returns boolean` — reads `school_teacher_employments` where status='active'.

RLS updates:
- School content INSERT/UPDATE/DELETE on `resources`/`videos`/`school_media` scoped to `is_school_owner(...) OR is_active_school_teacher(...)`.
- Owner always keeps UPDATE/DELETE on their `owner_user_id` rows (personal content).
- Content published to a school stays visible after teacher leaves (public SELECT unchanged).
- `organization_invitations`: school owners can manage rows for their school; invitee can SELECT/UPDATE their own by token via edge function (definer).
- `school_teacher_employments`: school owner sees/edits their school's rows; teacher sees their own rows.

Trigger: prevent DELETE on employment rows (force status transitions → permanent history).

## Milestone 2 — Invitation edge functions

- `teacher-invite` (school owner action): validates school ownership, looks up existing user by email/phone, creates `organization_invitations` row + pending `school_teacher_employments` row, returns secure link `https://<app>/invitations/<token>`. Sends email (via existing Lovable email infra when present) and stubs a WhatsApp deep-link (`https://wa.me/...?text=...`) that the UI can open.
- `invitation-accept` / `invitation-decline` (public, token-based): validates token + expiry, links to `auth.uid()` (requires sign-in), flips invitation + employment status atomically. Supports "sign up then accept" — creates the auth account via standard Supabase sign-up first, then this function attaches.
- `teacher-invitation-resend` and `teacher-invitation-cancel`.

## Milestone 3 — School-owner UI

Rewrite `SchoolTeachersTab.tsx`:
- Replace "Add Teacher" credential form with **Invite Teacher** dialog: tabs `Invite Existing` (search by email/phone) and `Invite New` (name/email/phone/subjects/department/title/qualification).
- Teacher list = union of active employments + pending invitations. Row actions: **Resend invite / Cancel invite / Suspend / Remove from school / Transfer / View history**. No "Delete teacher", no password reset.
- Employment history drawer per teacher.

## Milestone 4 — Teacher-side flows

- Route `/invitations/:token` → `InvitationLanding.tsx`:
  - Not signed in + no account → sign-up form → accept.
  - Not signed in + account exists (email match) → sign-in prompt → accept.
  - Signed in → "You've been invited to join X" with Accept / Decline.
- New `/teacher/employments` page in the teacher profile area: list current + past schools, leave-school action (sets status='left').
- Teacher public profile section: **Current schools** + **Employment history**.

## Milestone 5 — Upload flow & content attribution

- Upload dialogs (`UploadVideoDialog`, resource upload, `StudioVideoUpload`, school resource upload) get a **Publish As** select populated from: "My Profile" + every school where the current user has `status='active'` employment (plus schools they own).
- Selection sets `published_as` + `published_school_id` + `owner_user_id = auth.uid()`.
- School public pages query `WHERE published_school_id = :id`; teacher public profile queries `WHERE owner_user_id = :id AND published_as='user'`.
- Every school content card shows `Uploaded by <owner name>` linking to `/profile/:owner_user_id`.

## Milestone 6 — Cleanup & permissions

- When employment status flips off `active`, RLS immediately blocks that user from writing to that school's content (nothing to delete — content stays).
- Remove legacy `school_teachers` credential fields (`secret_code`, `teacher_uid`) from all NEW invitation flows; keep the table read-only for the deprecation window and mirror active employments there so existing teacher-login (`learner-auth` teacher_login) keeps working until Milestone 7 migrates it to standard Supabase auth.

## Technical notes

- Reusable invitation shape (`org_type`, `role`, `metadata`) lets us add learners/bursars/etc. later with zero schema change.
- Partial unique index: `CREATE UNIQUE INDEX ON school_teacher_employments(school_id, user_id) WHERE status IN ('pending_invite','active','suspended');` — permits historical `left`/`retired` rows for the same pair.
- Token: `encode(gen_random_bytes(32), 'hex')`, single-use (nulled on accept/decline), expires_at default `now() + interval '7 days'`.
- All new tables include timestamps + `update_updated_at_column` trigger.
- WhatsApp delivery is a client-side `wa.me` link opened after invite creation (no third-party integration needed unless you want automated sending — say the word and I'll wire Twilio/Meta).

## What I need from you to start

1. **Approve this plan**, or tell me which milestones to drop / reorder.
2. **Email sending**: shall I scaffold Lovable Auth email templates for the invitation email now (Milestone 2), or send plain text via the existing infra?
3. **Teacher-login migration**: OK to keep the old `school_teachers.secret_code` flow working in parallel until Milestone 7, then retire it?

Once you confirm, I'll ship Milestone 1 (DB migration) as the first change.
