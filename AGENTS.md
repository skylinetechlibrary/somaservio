
- Media processing state lives in `media_processing_jobs` (one active/completed job per media) plus server-only columns on `videos`; only service_role may write them — keeps processing server-controlled.
- Cloudflare media infra lives in `infra/cloudflare/soma-media/` (Worker + Container), deployed manually with Wrangler and excluded from the app build; all calls are HMAC-signed and gated by PROCESSING_ENABLED.
- Resource previews inherit their desktop left offset from AppShell's live sidebar state, falling back to zero outside the shell; this avoids reserving space for a hidden sidebar.
- Related-resource grids reuse ResourceCard itself and forward downloads to the Library download handler; this keeps card appearance, interactions and access flows consistent.
- Profile content tabs share a non-mutating sort helper and selector, sorting authorized rows before pagination; private downloads and saved activity remain on the personal profile only.
- BookshelfSelector renders one ordered book collection; container width determines row capacity and shared CSS sizing scales books and wooden decorations together, avoiding duplicated layouts and viewport-only sizing.
- Personal and public profiles reuse ProfileVideoCard and user-scoped saved_videos actions, keeping video presentation and bookmarking consistent without changing content access or ownership.
- Jobs share deadline normalization across date input, countdown and application gates, and encode reports with the existing feedback categories; this keeps calendar-day cutoffs and persisted feedback consistent.
- Resolve deep-linked videos within each authorized feed refresh and apply the combined results atomically; mutable feed state must not cancel or erase a selected video lookup.
