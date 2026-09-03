# Universal Share Engine + Dynamic Social Link Previews

One shared sharing system for every SOMA KONNECT content type, plus real content-specific WhatsApp/Facebook/X previews instead of the generic logo.

## The core constraint (important)

SOMA KONNECT is a client-rendered app. WhatsApp and Facebook crawlers do **not** run JavaScript, so the `<meta>` tags written by React (`Seo.tsx`) are never seen — crawlers only read the static tags in `index.html`, which is exactly why every shared link shows the SOMA logo and generic text today.

Fix: a public edge function (`share-preview`) that renders real HTML with per-item Open Graph tags and instantly redirects real humans to the canonical page. Share links become:

```
https://somakonnect.com/s/video/<id>      (canonical, human-facing)
        ↓ crawler-facing preview served by the edge function
https://<project>.supabase.co/functions/v1/share-preview/video/<id>
```

Copy Link and native share always hand out the SOMA URL; the crawler-facing URL is used only where a platform needs it (WhatsApp/FB/X/Telegram/LinkedIn share intents), and it 302s people straight to the real page — so the destination is always the content itself, never a homepage.

## 1. Content type registry (`src/lib/share/registry.ts`)

One place that defines, per type, how to fetch title, description, image, owner, canonical path, and shareability:

`video, resource, course, job, school, profile, anthem, exam, live, event, service, update, media`

Each entry declares its table, public/visibility filter, and field mapping. Adding a future type = one registry entry, no new sharing code.

## 2. Thumbnail fallback chain

1. content's own thumbnail/cover
2. owner image (school logo, creator avatar, employer logo)
3. generated SOMA-branded preview card (SVG→PNG rendered by the edge function from title/type/level/subject — no manual upload needed, cached in R2)
4. SOMA KONNECT logo

## 3. Edge function `share-preview`

- Reads `/{type}/{id}` and resolves it through the same registry (Deno copy under `supabase/functions/_shared/share-registry.ts`).
- Enforces visibility: private/unpublished/deleted → generic "Content unavailable" metadata, no leakage.
- Emits sanitised `og:title/description/image/url/type`, `twitter:card=summary_large_image`, canonical, plus `<script>location.replace(canonical)</script>` and a `<meta http-equiv="refresh">` fallback for humans.
- Generates the fallback preview image at `/share-preview/img/{type}/{id}.png` when no real image exists.

## 4. Client share engine

- `src/lib/share/shareContent.ts` — `shareContent({ type, id })`: resolves metadata, builds canonical URL, uses native share when available, otherwise opens the dialog; records a share (debounced per user+item so repeat clicks don't inflate counts) via the existing `increment_*_share` RPCs.
- `src/components/share/ShareDialog.tsx` — one dialog: "Share with SOMA friends" (contacts search, multi-select, sends an internal share card through the existing messaging tables) + external row (WhatsApp, Facebook, X, Telegram, LinkedIn, Email, Copy Link).
- `src/components/share/ShareButton.tsx` — drop-in trigger.

## 5. Replace the per-feature share code

`VideoShareDialog`, `ResourceShare`, `ShareJobMenu`, and the inline `clipboard.writeText` handlers in schools, school resources, memo media, anthems, services, profiles and jobs all switch to `ShareButton`/`shareContent`. Existing counters and optimistic UI stay.

## 6. Internal share cards

Messages carry a structured share payload (type, id, title, thumbnail, subtitle); `MessageBubble` renders a clickable preview card that opens the exact content.

## 7. SEO alignment

`Seo.tsx` stays the single source of on-page metadata; the registry feeds it the same title/description/image so client and crawler agree. `/s/:type/:id` resolves to the canonical route. No private content indexed, no duplicate URLs.

## Files

- New: `src/lib/share/registry.ts`, `src/lib/share/shareContent.ts`, `src/lib/share/urls.ts`, `src/components/share/ShareDialog.tsx`, `ShareButton.tsx`, `ShareCard.tsx`
- New: `supabase/functions/share-preview/index.ts`, `supabase/functions/_shared/share-registry.ts`, `_shared/og-image.ts`
- Edit: `Seo.tsx`, `src/lib/seo.ts`, `App.tsx` (`/s/:type/:id`), and each feature's share call sites
- Remove: `VideoShareDialog.tsx`, `ResourceShare.tsx`, `ShareJobMenu.tsx` after migration

## Out of scope for this pass

- Rewriting existing counters/analytics schemas (reused as-is)
- Slug-based URLs for types that don't already have slugs (IDs stay; slugs where a slug column exists, e.g. schools)
