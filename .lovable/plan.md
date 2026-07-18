
# Teacher Invitation & Registration — Secure Rebuild

## Goals

- Teachers always have their own SOMA KONNECT account (email+password or Google), never share the school owner's session.
- Invitations only create an **employment** relationship (`school_teacher_employments`).
- Email delivery works via Resend (secret already required).
- Legacy Teacher ID + Secret Code login is removed everywhere.
- After accepting, teachers land on the **Teacher Dashboard**, never the School Page/Dashboard.

## 1. Secret / Config

- Require `RESEND_API_KEY` (edge function secret). If missing, the invite email step fails loud — no silent WhatsApp fallback. WhatsApp link stays only as a manual sharing helper the owner can copy if they choose to, but it's no longer the primary path and the UI won't imply "invitation sent" without a real email send.
- I will call `secrets--add_secret` for `RESEND_API_KEY` so the user is prompted to enter it. Doc note: it lives in Supabase Edge Function Secrets (Cloud → Secrets).

## 2. Edge function: `teacher-invitations`

Changes to `supabase/functions/teacher-invitations/index.ts`:

- `create`:
  - Strict email validation (regex + required — email is now mandatory; phone/WhatsApp is optional side channel).
  - Reject if an **active** invitation already exists for `(school_id, lower(email))`.
  - Reject if an **active employment** already exists for that email at that school.
  - Send email via Resend. If Resend returns non-2xx or `RESEND_API_KEY` is missing, return `{error: "email_failed", details}` with HTTP 200 so the UI shows a real message instead of "invitation created".
  - Response includes `email.sent: true` only on real success.
- `accept`:
  - Requires an authenticated user whose `auth.users.email` (case-insensitive) matches `invitation.email`. If not, return `{error: "email_mismatch"}`. This blocks the "sign in as school owner and accept" path and enforces the Google-email match requirement.
  - Creates/activates employment row (existing logic).
  - Returns `{ok: true, school_id, redirect: "/teacher-dashboard"}`.
- `lookup`: also returns whether an account exists for the invited email (so the landing page can route to register vs sign-in) — via a service-role lookup of `auth.admin.listUsers` filtered by email, or a `profiles` email lookup (already used).

## 3. New page: `/invitations/:token/register`

`src/pages/InvitationRegister.tsx`:

- Looks up invitation via `teacher-invitations` `lookup`.
- Form fields: First name, Last name, Email (pre-filled, disabled), Password, Confirm password. "Continue with Google" button.
- On submit:
  - `supabase.auth.signUp({email, password, options: {data: {first_name, last_name}, emailRedirectTo: `${origin}/invitations/${token}` }})`.
  - If session returned immediately (email confirmation disabled) → call `accept` → navigate `/teacher-dashboard`.
  - If confirmation required → show "check your email"; after confirm, they'll return to invitation landing which auto-accepts.
- Google button: `supabase.auth.signInWithOAuth({provider: "google", options: {redirectTo: `${origin}/invitations/${token}` }})`. After redirect, invitation landing verifies email match and accepts.

## 4. Update `InvitationLanding.tsx`

- On load: lookup invitation.
- If not signed in:
  - If invitation email already has an account → button "Sign in to accept" (routes to `/auth` with `post_login_redirect` back here).
  - Else → button "Create your teacher account" → `/invitations/:token/register`.
- If signed in:
  - Enforce `session.user.email == invitation.email` (case-insensitive). If mismatch → show explicit error "This invitation was sent to X. Please sign out and sign in with that email." with Sign-out button.
  - If match → auto-invoke `accept` and redirect to `/teacher-dashboard`.

## 5. Teacher Dashboard route

- Ensure `/teacher-dashboard` renders `TeacherEmployments` (or existing teacher landing). Add the route to `App.tsx` if missing. This is where accepted teachers land — scoped strictly to their employments; no school-owner UI.

## 6. Remove Legacy Teacher ID + Secret Code login

- `src/pages/SchoolAccess.tsx`: remove the Teacher tab entirely; keep Learner tab only. Rename page title to "Learner Access".
- `supabase/functions/learner-auth/index.ts`: remove the `teacher_login` action branch.
- `src/pages/TeacherSchoolDashboard.tsx`: retire (redirect to `/teacher-dashboard`) since it depended on `teacher_session_context` in localStorage.
- Any nav entry pointing to teacher-code login (AppSidebar, Navigation, SchoolHomeTab links) — remove.
- Clear `teacher_active_school` / `teacher_session_context` localStorage on load of new dashboard (defensive cleanup).
- `school_teachers` table is left in place (historical data + learner-teacher secret still exists in `generate_secret_code`), but no code path writes new rows or authenticates against them. We do **not** drop it in this pass to avoid data loss; noted for a follow-up.

## 7. Owner UI — `TeacherInvitationsPanel.tsx`

- Show clear success only when `email.sent === true`; otherwise show error with retry.
- Remove WhatsApp as the default action; keep a small "Copy WhatsApp link" secondary control.
- Add inline email format validation before submit.

## 8. Security review

- `accept` server-side check that JWT email == invitation email closes the privilege-escalation path (school owner cannot accept a teacher invite from their own account).
- RLS on `school_teacher_employments` unchanged; teacher permissions continue to derive from `is_active_school_teacher()` only.
- Never expose invitation `token` in listings to non-owners; unchanged.

## Files touched

- `supabase/functions/teacher-invitations/index.ts` (rewrite create/accept/lookup)
- `src/pages/InvitationLanding.tsx` (rewrite flow)
- `src/pages/InvitationRegister.tsx` (new)
- `src/pages/SchoolAccess.tsx` (remove Teacher tab)
- `supabase/functions/learner-auth/index.ts` (remove teacher_login)
- `src/pages/TeacherSchoolDashboard.tsx` (redirect shim)
- `src/App.tsx` (add `/invitations/:token/register`, ensure `/teacher-dashboard`)
- `src/components/school-owner/TeacherInvitationsPanel.tsx` (email-first UX)
- Any sidebar/nav links that reference teacher-code login

## What I need from you

1. Confirm the plan.
2. When I trigger the secret prompt, paste your **Resend API key** (starts with `re_`). It's stored as an Edge Function secret; the school owner never sees it.
