
- Media processing state lives in `media_processing_jobs` (one active/completed job per media) plus server-only columns on `videos`; only service_role may write them — keeps processing server-controlled.
- Cloudflare media infra lives in `infra/cloudflare/soma-media/` (Worker + Container), deployed manually with Wrangler and excluded from the app build; all calls are HMAC-signed and gated by PROCESSING_ENABLED.
