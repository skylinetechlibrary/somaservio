
- Media processing state lives in `media_processing_jobs` (one active/completed job per media) plus server-only columns on `videos`; only service_role may write them — keeps processing server-controlled.
- Cloudflare media infra lives in `infra/cloudflare/soma-media/` (Worker + Container), deployed manually with Wrangler and excluded from the app build; all calls are HMAC-signed and gated by PROCESSING_ENABLED.
- Resource previews inherit their desktop left offset from AppShell's live sidebar state, falling back to zero outside the shell; this avoids reserving space for a hidden sidebar.
- Related resource cards reuse the Library PDF thumbnail renderer and keep list/card mode within the side panel; this preserves existing selection and access flows.
