
- Media processing state lives in `media_processing_jobs` (one active/completed job per media) plus server-only columns on `videos`; only service_role may write them — keeps processing server-controlled.
