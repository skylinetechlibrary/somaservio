# Private messaging validation and scaling boundaries

The existing conversations, participants and messages remain the source of truth. New sends use a caller-generated UUID, server-confirmed ownership/recipient and an idempotent RPC. Read acknowledgements are bounded and recipient-only. History and conversation queries use timestamp/UUID cursors and bounded pages. The chat window virtualizes loaded rows. Subscriptions target the active conversation and the authenticated recipient, never every user's messages.

## Explicit limits and remaining work
- Files: 50 MB, 10 per selection; active content/executables rejected. Owner/conversation-scoped paths; private signing expires in five minutes; no public proxy or generic multipart route for chat buckets. R2 signed PUT includes the declared content length/type. Download checks membership and stored-message association; expired links can be resolved again.
- Recordings use the browser-supported format and retain preview/cancel before sending. Playback uses a persistent audio element, pause/seek and 1/1.5/2 speeds. The waveform currently represents playback progress, not a decoded amplitude analysis.
- No end-to-end encryption: previous base64-encoded records remain readable; new messages do not use the misleading encryption flag.
- Image compression/background processing, durable resumable uploads and content-signature/antivirus validation are not implemented. No processing jobs or media-engine switches were activated.
- Contact discovery currently loads at most 100 follow connections. Chat-list search covers loaded conversations; message search uses bounded server queries. Full indexed cross-inbox search remains future work.
- Active conversation polling reconciles edits/reactions if no scoped event arrives. Presence heartbeat logic is inherited; offline multi-device accuracy requires further real-device validation.
- Do not claim million-user capacity. Validate query plans against realistic histories, then load-test authenticated clients at progressively increasing concurrency, measuring p95 send/receive latency, reconnect duplication, database CPU, channel count and receipt throughput. Preserve a replaceable realtime transport if a dedicated broker becomes necessary; no external broker has been provisioned.

## Verification boundaries
Local rule and database tests are not real-account end-to-end tests. This externally managed Supabase project has no available managed browser session. Two-account text/voice/photo/video/document delivery, read receipts, interrupted uploads, R2 playback/download and physical Android/iPhone testing must remain UNVERIFIED until exercised with real accounts/devices. No load test has been run.
