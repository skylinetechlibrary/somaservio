## Goal
Enforce strict per-level data isolation across the entire app. Every authenticated user only sees data matching their `profiles.education_level` (nursery | primary | secondary | university). Library, Educational Videos, and Schools have zero cross-level fallback.

## Current state (audit)
- `profiles.education_level` already exists and is set during onboarding.
- Already level-tagged in DB: `resources.education_level`, `videos.level`, `exams.level`, `ai_tutor_sessions.level`, `jobs.class_level`, `live_sessions.class_level`, `school_quizzes.class_level`, `scheduled_sessions.class_level`.
- NOT level-tagged: `schools`, `service_providers`/services, `provider_services`, `notifications`/communications, `school_resources`, plus a few smaller content tables.
- Frontend: most listing pages do NOT filter by the user's level today. Several modules fall back to mixed content when no level is selected.

## Plan

### 1. Database — add `education_level` where missing
Migration adding `education_level text` (nullable for now to avoid breaking existing rows) + index on `(education_level)` to:
- `schools`
- `service_providers`
- `provider_services`
- `school_resources`
- `platform_communications` (if present)
- `trending_*` tables if present

Backfill rule (best-effort, non-destructive):
- `schools.education_level` ← derived from `category` enum (nursery/primary/secondary/university/mixed). "Mixed" stays NULL and is treated as multi-level via a new `education_levels text[]` column.
- Others: leave NULL until owners edit.

Add `education_levels text[]` to `schools` and `service_providers` to support institutions that serve multiple levels (e.g. a school that does both primary and secondary). Filtering rule: a row matches a user's level if `education_level = user.level OR user.level = ANY(education_levels)`.

### 2. Helper: `current_user_level()`
SECURITY DEFINER SQL function returning `profiles.education_level` for `auth.uid()`. Used by RLS and views.

### 3. RLS — tighten SELECT policies
For each public listing table, replace permissive SELECTs with:
```
USING (
  auth.uid() IS NULL  -- public/anon: keep current behavior, frontend will still filter
  OR education_level IS NULL  -- legacy rows: visible until owner sets level
  OR education_level = public.current_user_level()
  OR public.current_user_level() = ANY(education_levels)
  OR owner_id = auth.uid()
  OR public.has_role(auth.uid(),'admin')
)
```
Tables: `schools`, `resources`, `videos`, `exams`, `service_providers`, `provider_services`, `jobs` (using `class_level`/`education_level` mapping), `school_resources`.

Note: hard-locking anon users to "no level" would break public marketing pages. We allow anon read, but the frontend enforces level-only filtering once a user is signed in. (This matches the user's "frontend rules" requirement: re-filter on the client.)

### 4. Owner UX — capture level on create/edit
Add a required "Education Level(s)" multi-select to:
- AddSchoolForm + SchoolDetailsTab
- AddServiceDialog + provider profile edit
- Resource upload form
- Video upload wizard
- Exam create form
- Job post dialog

### 5. Frontend — global level guard
- New hook `useUserLevel()` returning `{ level, loading }` from `profiles.education_level`, cached in React Query with key `['user-level', userId]`.
- New helper `applyLevelFilter(query, level)` for Supabase query builders: `.or('education_level.eq.<lvl>,education_levels.cs.{<lvl>}')`.
- Wire into every list hook: `useSchools`, `useResources` / library queries, `useVideos` (educational tab only — feed videos stay mixed), `useExams`, `useJobs`, `useServices`, `useAITutor` history, `useTrending*`, search.
- Clear React Query cache on level change (`queryClient.removeQueries()` in onboarding submit + when `profiles.education_level` updates).
- Persisted RQ cache key gets the level appended (`buster: 'v1-<level>'`) so refresh after level change doesn't show stale cross-level rows.

### 6. Library / Videos / Schools — no fallback
Remove the existing fallback that retries with default education level when no rows match. Show a proper empty state instead.

### 7. Search & Trending
- Global search edge function / client calls add `education_level` filter from the caller's profile.
- Trending lists (Trending Schools, Trending Resources, etc.) apply the same level filter before ordering by popularity.

### 8. Verification
- Sign in as a primary user, confirm Schools/Library/Videos/Exams/Jobs/Services/AI Tutor only return primary or null-level rows.
- Switch user level → cache clears, lists repopulate.
- Anon user on `/schools` still sees the public page.

## Technical notes

- Schools without `education_level` set will remain visible (NULL pass-through) so we don't blank the site overnight. Owners get a banner: "Set your school's education level to keep appearing in level-filtered listings."
- Boarding/gender filters and category filters stay; they refine within the locked level scope.
- We are NOT touching messaging, followers, notifications between specific users — those are person-scoped, not content-scoped.
- "Communications" = `platform_communications`: targeting by level becomes mandatory; existing global broadcasts stay (NULL pass-through).

## Scope of work
- 1 DB migration (schema + RLS + helper function + indexes).
- ~6 owner-side forms updated.
- 1 new hook + 1 query helper.
- ~10 list hooks/components updated to apply level filter and drop fallbacks.
- Cache invalidation wiring.

This is a large change. I'll ship it in this single migration + frontend pass after you approve.
