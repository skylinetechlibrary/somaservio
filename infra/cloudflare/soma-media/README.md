# SOMA Media Engine — Cloudflare setup (Phase 3)

This folder is **not** part of the web app build. It is deployed manually to Cloudflare with Wrangler.

```text
Supabase media_processing_jobs ──(HMAC-signed POST /jobs)──▶ soma-media-worker
   ▲                                                              │ claims job atomically
   └──────────── service-role REST updates ◀──────────────────────┤ presigns R2 GET (15 min)
                                                                  ▼ HMAC-signed POST /probe
                                                         soma-ffmpeg container (ffprobe/ffmpeg)
```

## What exists
- `container/` — Debian bookworm + Node 20 + FFmpeg/FFprobe, non-root user, `tini`, temp dir `/tmp/soma-work` (deleted per request). Endpoints: `GET /health`, `POST /probe` (real ffprobe), `POST /process` (returns 501 — not implemented).
- `worker/` — `soma-media-worker` with Container binding `FFMPEG` → class `SomaFfmpeg` (container name `soma-ffmpeg`). Endpoints: `GET /health`, `POST /jobs`.
- Kill switch: `PROCESSING_ENABLED=false` by default → all jobs rejected with 503.

## Security
- Supabase → Worker: `x-soma-timestamp` + `x-soma-signature = hex(HMAC-SHA256(SOMA_WORKER_SECRET, "<ts>.<body>"))`, 5-minute window.
- Worker → Container: same scheme with a separate `CONTAINER_SHARED_SECRET` (injected as a container env var, never in the image).
- Idempotency: the Worker claims a job with a conditional update (`status in (pending,queued)` → `processing`); a duplicate call gets 409 and does nothing. The database already allows only one active/completed job per media.
- Service-role key and R2 keys live only in Worker secrets. Nothing uses `VITE_` variables.

## Manual steps
1. Cloudflare account on **Workers Paid** (Containers require it). Install Docker locally and Node 20.
2. `cd infra/cloudflare/soma-media/worker && npm install && npx wrangler login`
3. Generate two random secrets (`openssl rand -hex 32`) — one for `SOMA_WORKER_SECRET`, one for `CONTAINER_SHARED_SECRET`.
4. Set secrets:
   ```sh
   npx wrangler secret put SOMA_WORKER_SECRET
   npx wrangler secret put CONTAINER_SHARED_SECRET
   npx wrangler secret put SUPABASE_URL              # https://ektkqvtsneldsgwuoapm.supabase.co
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put R2_ACCOUNT_ID             # = CLOUDFLARE_ACCOUNT_ID
   npx wrangler secret put R2_ENDPOINT               # https://<account>.r2.cloudflarestorage.com
   npx wrangler secret put R2_ACCESS_KEY_ID          # read-only token is enough for Phase 3
   npx wrangler secret put R2_SECRET_ACCESS_KEY
   npx wrangler secret put R2_BUCKET_NAME
   ```
   `CLOUDFLARE_API_TOKEN` is only needed by Wrangler/CI (Workers Scripts + Containers edit), not by the Worker at runtime.
5. `npx wrangler deploy` (builds and pushes the container image).
6. Check `GET https://soma-media-worker.<subdomain>.workers.dev/health`.
7. Leave `PROCESSING_ENABLED` as `"false"` until a later phase wires Supabase to call `/jobs`. To test manually, set it to `"true"`, insert one job row with the service role, and send a signed POST.
8. Later phase: store the same `SOMA_WORKER_SECRET` and Worker URL as Supabase secrets for the enqueue function.

## Local validation (no Cloudflare account needed)
```sh
cd infra/cloudflare/soma-media/worker
npm install
npx tsc --noEmit -p .
npx wrangler deploy --dry-run --containers-rollout=none --outdir /tmp/soma-out   # no Docker needed
docker build -t soma-ffmpeg:local ../container                                    # needs Docker
docker run --rm -p 8080:8080 -e CONTAINER_SHARED_SECRET=localtest soma-ffmpeg:local
curl http://localhost:8080/health
npx wrangler dev   # create worker/.dev.vars first; never commit it
```

## Deploy (only when ready — keeps PROCESSING_ENABLED=false)
```sh
npx wrangler login
npx wrangler secret put ...   # see step 4
npx wrangler deploy --dry-run # with Docker running, validates the image build
npx wrangler deploy
curl https://soma-media-worker.<subdomain>.workers.dev/health
```

## Not implemented yet
Transcoding, HLS packaging, uploading outputs to R2, verification, cleanup, automatic job creation on upload, player changes.
