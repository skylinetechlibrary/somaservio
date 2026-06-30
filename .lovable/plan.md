## Phase 2 — Soma Konnect Studio

Phase 1 shipped the shell, dashboard, content/video/resource workspaces, settings, copyright centre, and the XHR R2 uploader. Phase 2 makes the data real and the upload experience production-grade, then layers in role-specific dashboards.

---

### 1. Real analytics event pipeline
Replace the "Coming soon" tiles (Watch Time, Traffic Sources, Devices, Countries, Retention) with actual data.

Migration adds:
- `public.content_events` — unified event log: `id`, `user_id` (nullable for anon), `session_id`, `content_type` ('video'|'resource'|'anthem'|'live'), `content_id`, `owner_id`, `event_type` ('view'|'watch_heartbeat'|'complete'|'download'|'share'|'like'), `seconds`, `position`, `referrer`, `path`, `device` ('mobile'|'tablet'|'desktop'), `os`, `browser`, `country`, `region`, `city`, `created_at`. Indexed on `(owner_id, created_at)` and `(content_type, content_id)`.
- `public.video_watch_sessions` — aggregated watch session (id, video_id, user_id, started_at, last_heartbeat_at, watched_seconds, completed). One row per user/session for accurate watch-time + retention.
- GRANTS + RLS: anon/authenticated INSERT; owners SELECT their rows; admin SELECT all.

New edge function `track-event` (public, rate-limited per IP) — accepts batched events, enriches with country via Cloudflare `cf-ipcountry` header, stores in `content_events`. Frontend hook `useEventTracker` flushes every 10s or on visibility change.

Frontend instrumentation (no UI redesign):
- `VideoCard`/`EducVideoPlayerDialog`: emit `view` once, `watch_heartbeat` every 10s, `complete` at 90%.
- `ResourcePreview` + `DownloadButton`: emit `view`/`download`.
- `Anthems` audio player: emit `view`/`watch_heartbeat`.

Studio Analytics page rewritten to query `content_events` for the channel:
- Watch time, average view duration, completion rate, retention curve (% viewers at each 10% bucket).
- Traffic sources (referrer host grouping).
- Device + OS + browser breakdowns.
- Top countries / cities map list.
- Top-performing videos & resources tables.

Dashboard tiles wire the new numbers (Watch Time goes live).

### 2. Resumable + persistent R2 uploads
Upgrade `src/lib/r2-upload.ts` from single PUT to **multipart**:
- New edge function `r2-multipart` with actions: `create`, `sign-part`, `complete`, `abort`. Uses SigV4 from `_shared/r2.ts`.
- 8 MB parts, parallel 3-at-a-time, per-part retry with backoff.
- Pause / resume / cancel controls on `R2UploadProgress`.
- Persist `{ uploadId, key, parts[], file metadata }` to `localStorage`; on reload, Studio Upload page offers "Resume previous upload".
- SHA-256 streamed in a WebWorker so large files don't block the UI.

`StudioVideoUpload` and `StudioResources` upload flows switch to the new pipeline. Public Library/Videos upload dialogs keep their single-PUT path (no public-UI changes) but are routed through the same helper so they benefit from retry.

### 3. Role-specific Studio dashboards
Channel switcher already exists; this wires actual scoping + extra widgets.

- **School channel** (`channel.type === 'school'`):
  - Scope videos/resources/analytics to `school_id` (already on `school_resources`; add optional `school_id` to `videos` via migration, nullable, indexed).
  - New sidebar entries: **Teachers**, **Classes**, **Announcements** (link into existing School Owner tabs inside the Studio shell via iframe-free re-mount).
  - Dashboard widgets: top teachers by uploads, top classes by engagement, follower growth from `school_followers`.
- **Teacher channel** (`channel.type === 'teacher'`):
  - Scope to `school_teachers.user_id` within the selected school.
  - Widgets: my lessons, my live sessions, student reach (distinct viewers in `content_events`).
- **Exam Board channel** (`channel.type === 'exam_board'`):
  - Scope to `exam_boards.user_id`.
  - Widgets: past papers, marking guides, official notices, exam orders revenue (read-only summary from `exam_orders`).

`useStudioChannel` gets a `scopeFilter()` helper so every Studio query uses one consistent filter.

### 4. Comments moderation (real)
`StudioComments` becomes a real queue:
- Combined feed from `video_comments` + `anthem_comments` for the channel.
- Reply (insert), hide (`is_hidden` column — migration adds it to both), delete, bulk select.
- Realtime via Supabase channel for new comments on owned content.

### 5. Copyright workflow completion
- Admin review screen at `/studio/copyright` for admins shows all `copyright_claims` with actions: mark `reviewing`, `upheld` (auto-hides the content), `dismissed`, `appealed`.
- Notifications inserted on every status change.
- Reporter sees status + admin notes in their own list.

---

### Files

**New**
- `supabase/functions/track-event/index.ts`
- `supabase/functions/r2-multipart/index.ts`
- `src/hooks/useEventTracker.tsx`
- `src/lib/r2-multipart.ts`
- `src/workers/sha256.worker.ts`
- `src/components/studio/AnalyticsRetentionChart.tsx`
- `src/components/studio/AnalyticsBreakdown.tsx`
- `src/components/studio/UploadResumeBanner.tsx`
- `src/pages/studio/StudioSchoolTeachers.tsx`
- `src/pages/studio/StudioSchoolClasses.tsx`
- `src/pages/studio/StudioAnnouncements.tsx`

**Edited**
- `src/lib/r2-upload.ts` — wraps multipart helper, keeps existing API.
- `src/components/studio/R2UploadProgress.tsx` — pause/resume/cancel.
- `src/pages/studio/StudioVideoUpload.tsx`, `StudioResources.tsx` — resumable flow.
- `src/pages/studio/StudioAnalytics.tsx`, `StudioDashboard.tsx`, `StudioAudience.tsx`, `StudioComments.tsx`, `StudioCopyright.tsx` — real data.
- `src/hooks/useStudioChannel.tsx` — `scopeFilter()`.
- `src/components/studio/StudioSidebar.tsx` — role-aware items.
- `src/components/videos/VideoCard.tsx`, `EducVideoPlayerDialog.tsx`, `src/components/library/ResourcePreview.tsx`, `DownloadButton.tsx`, `src/pages/Anthems.tsx` — event tracking calls only (no visual changes).

**Migrations (one file)**
- `content_events`, `video_watch_sessions` tables + grants + RLS + indexes.
- `videos.school_id` (nullable), `video_comments.is_hidden`, `anthem_comments.is_hidden`.
- `track-event` is a public edge function; `r2-multipart` requires JWT.

### Out of scope (Phase 3)
Monetization tables, Stripe/Paddle, course sales, server-side transcoding, AI auto-thumbnails.

---

**Approve and I'll ship Phase 2 in one pass.**
