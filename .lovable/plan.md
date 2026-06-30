# Soma Konnect Studio — Implementation Plan

This is a very large feature. To ship it well without breaking existing flows, I'll deliver it in **3 phases**. Phase 1 lays the full foundation (shell, routing, permissions, dashboard, content management, analytics wiring to existing tables). Phases 2 and 3 build on it. Nothing in the public UI (Library, Videos pages, cards, filters) is redesigned — Studio is purely additive.

---

## Architecture

- New route tree: `/studio/*` (lazy-loaded), guarded by `ProtectedRoute` + a new `useStudioAccess()` hook.
- Studio uses existing **auth, DB, RLS, R2 storage, profiles, roles**. No second login. No new auth table.
- New layout: `StudioShell` with permanent left sidebar (desktop), drawer (mobile), top bar with channel switcher (personal / school / exam board / provider context the user owns).
- All data sourced from existing tables: `videos`, `resources`, `live_sessions`, `followers`, `school_followers`, `provider_followers`, `video_views`, `video_likes`, `video_comments`, `saved_videos`, `downloads`, `resource_likes`, `saved_resources`, `notifications`, `school_teachers`, `exams`, `exam_orders`.

## Access control (`useStudioAccess`)
Grants Studio if user is any of:
- admin / exam_board role
- owner of an approved school (`schools.owner_id` + status approved)
- approved service_provider (`service_providers.user_id`)
- teacher record in `school_teachers`
- has any uploaded video or approved resource (independent educator)

Otherwise redirected to `/` with a toast: "Studio is for approved creators."

## Phase 1 — Foundation (this delivery)

### Routing & shell
- `src/pages/studio/StudioLayout.tsx` — sidebar + content area, responsive, collapsible.
- `src/components/studio/StudioSidebar.tsx` — Dashboard, Content, Videos, Resources, Live, Analytics, Audience, Comments, Monetization (locked), Copyright, Settings.
- `src/components/studio/StudioTopbar.tsx` — channel switcher, search, back to Soma Konnect.
- `src/hooks/useStudioAccess.tsx`.
- Add nested routes in `src/App.tsx` under `/studio`.
- Add "Studio" entry in user menu / sidebar for eligible users only.

### Dashboard (`/studio`)
Stat cards (real data, scoped to current user/channel):
- Total Views (sum `videos.views_count`)
- Watch Time (sum `video_views.watch_seconds` if present; else estimated)
- Followers (`followers` + `school_followers` + `provider_followers` depending on channel)
- Total Videos, Live Sessions, Resources Uploaded, Resource Downloads, Total Likes, Comments
- Revenue / Pending Payouts shown as "Coming soon" cards

Charts (Recharts, already installed via shadcn):
- Daily views (last 30d) — `video_views` group by day
- Monthly views (last 12m)
- Downloads trend
- Followers growth
- Popular subjects / classes / resources (top-N bar charts)

### Content management (`/studio/content`)
- Unified table (videos + resources tabs).
- Statuses: Draft, Pending Review, Published, Hidden, Rejected, Archived (uses existing `status` columns; missing statuses treated as Draft/Published).
- Search, filter (type/status/subject/class), sort (date, views, downloads, likes), bulk actions (publish, hide, archive, delete).
- Row actions: Edit, Analytics, Duplicate, Republish, Delete.

### Videos workspace (`/studio/videos`)
- Reuses existing `UploadVideoDialog` for now but wrapped in a new **Studio Upload** page that adds:
  - Tabs: **Upload File** (R2 via `uploadToR2` to `library-resources` video folder or future `videos` bucket) vs **Embed Link** (YouTube/Vimeo/Facebook — TikTok blocked with inline message).
  - Upload progress, speed, ETA, pause/resume/retry/cancel (XHR-based uploader to a presigned R2 URL).
  - Thumbnail auto-generation from first frame + custom thumbnail upload.
  - Metadata: title, description, education level, category, subject(s), class(es), themes, topics (fetched from existing syllabus tables), language, tags, keywords, visibility, playlist.
  - **Copyright gate**: three required checkboxes before Publish.
  - SHA-256 hash computed client-side, stored on the row; duplicate detection query.
  - Processing states: Uploading → Processing → Ready → Published → Failed.

DB migration (Phase 1):
```
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS content_hash text,
  ADD COLUMN IF NOT EXISTS original_filename text,
  ADD COLUMN IF NOT EXISTS file_size bigint,
  ADD COLUMN IF NOT EXISTS resolution text,
  ADD COLUMN IF NOT EXISTS codec text,
  ADD COLUMN IF NOT EXISTS processing_status text DEFAULT 'ready',
  ADD COLUMN IF NOT EXISTS copyright_acknowledged_at timestamptz;
CREATE INDEX IF NOT EXISTS videos_content_hash_idx ON public.videos(content_hash);
```
Grants reaffirmed; existing RLS unchanged.

### Resources workspace (`/studio/resources`)
Reuses existing UploadForm in a Studio-styled page. Adds list management (edit / archive / duplicate / analytics) — same RLS already enforced.

### Live (`/studio/live`)
Cards linking to existing `/go-live`, `/live-now`, scheduled sessions list with quick "Start" action. No new infra.

### Analytics (`/studio/analytics`)
Detailed charts: views, downloads, watch time (when available), completion rate (placeholder when no data), audience retention (placeholder), traffic sources (placeholder), device types (placeholder), countries (placeholder), education levels, popular subjects/classes, most-downloaded resources, most-viewed videos. Real data where the schema supports it; "Coming soon" empty-states elsewhere — never fake numbers.

### Audience (`/studio/audience`)
- Followers list with avatars
- Comments (videos + anthems) with reply
- Bookmarks/Likes counts
- Community → "Coming soon"

### Comments (`/studio/comments`)
Unified moderation queue across videos and resources (reply, hide, delete).

### Monetization (`/studio/monetization`)
Locked screen with roadmap cards (Earnings, Premium content, Subscriptions, Course Sales, Sponsored, Ads, Wallet, Withdrawals, Transactions). No DB changes yet — pure UI.

### Copyright Centre (`/studio/copyright`)
- Report stolen content (form → admin notification)
- My claims, notices, appeals (read from a new lightweight table)

DB migration:
```
CREATE TABLE public.copyright_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  content_type text NOT NULL,           -- 'video' | 'resource'
  content_id uuid NOT NULL,
  original_url text,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending|reviewing|upheld|dismissed|appealed
  admin_notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.copyright_claims TO authenticated;
GRANT ALL ON public.copyright_claims TO service_role;
ALTER TABLE public.copyright_claims ENABLE ROW LEVEL SECURITY;
-- policies: reporter can read own; admin can read/update all; insert by authenticated.
```

### Settings (`/studio/settings`)
Profile, branding (banner upload to R2 — new column `profiles.banner_url`), logo, channel info, social links, notification prefs (reuses existing if present, otherwise simple JSON column), privacy, security (link to existing account screens).

Migration: `ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banner_url text, ADD COLUMN IF NOT EXISTS social_links jsonb DEFAULT '{}'::jsonb;`

### Role-specific dashboards
Channel switcher determines which extra widgets appear:
- **School channel**: Teachers, School Resources, School Videos, Announcements, School Analytics.
- **Teacher channel**: Lessons, Resources, Videos, Students, Followers, Analytics.
- **Exam Board channel**: Past Papers, Marking Guides, Exams, Official Notices.

## Phase 2 (future, not in this delivery)
- Real device/country/traffic analytics (requires event tracking table + edge function).
- Pause/resume multipart R2 uploads with persistence across reload.
- Server-side video transcoding pipeline.

## Phase 3 (future)
- Monetization tables (`creator_wallets`, `transactions`, `payouts`) + Stripe/Paddle wiring.
- Course sales, subscriptions, ads.

## Files created in Phase 1 (this delivery)
- `src/pages/studio/StudioLayout.tsx`
- `src/pages/studio/StudioDashboard.tsx`
- `src/pages/studio/StudioContent.tsx`
- `src/pages/studio/StudioVideos.tsx`
- `src/pages/studio/StudioVideoUpload.tsx`
- `src/pages/studio/StudioResources.tsx`
- `src/pages/studio/StudioLive.tsx`
- `src/pages/studio/StudioAnalytics.tsx`
- `src/pages/studio/StudioAudience.tsx`
- `src/pages/studio/StudioComments.tsx`
- `src/pages/studio/StudioMonetization.tsx`
- `src/pages/studio/StudioCopyright.tsx`
- `src/pages/studio/StudioSettings.tsx`
- `src/components/studio/StudioSidebar.tsx`
- `src/components/studio/StudioTopbar.tsx`
- `src/components/studio/StatCard.tsx`
- `src/components/studio/ChannelSwitcher.tsx`
- `src/components/studio/CopyrightGate.tsx`
- `src/components/studio/R2UploadProgress.tsx`
- `src/hooks/useStudioAccess.tsx`
- `src/hooks/useStudioStats.tsx`
- `src/hooks/useStudioChannel.tsx`
- `src/lib/r2-upload.ts` (XHR-based uploader: progress/speed/ETA/abort)
- Edits: `src/App.tsx` (routes), `src/components/UserMenu.tsx` & sidebar (Studio link for eligible users)
- 1 migration: videos copyright/processing columns + profiles banner/social + copyright_claims table.

## What stays untouched
Public Videos, Library, Schools, Services, Jobs, Anthems pages — zero design changes. Existing upload dialogs remain functional for backward compatibility; Studio adds a parallel professional flow.

---

**Approve and I'll build Phase 1 in one pass.** Phases 2 and 3 will follow as separate requests so each ships verified.
