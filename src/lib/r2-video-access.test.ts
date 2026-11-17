import { test } from "node:test";
import assert from "node:assert/strict";
import { authorizeAnonymousRead, videoProxyUrls } from "../../supabase/functions/_shared/r2-object-access.ts";

const BASE = "https://project.supabase.co";
const PATH = "user-1/1783284545230-6plqae-lesson.mp4";
const STORED = `${BASE}/functions/v1/r2-public/library-resources/${PATH}`;

/** Minimal caller-scoped client: `visible` holds the video_url values RLS lets this caller read. */
function fakeClient(visible: string[]) {
  const make = (table: string) => {
    const q: any = {
      select: () => q,
      eq: () => ({ limit: async () => ({ data: [], error: null }) }),
      in: (_col: string, values: string[]) => ({
        limit: async () => ({
          data: table === "videos" && values.some((v) => visible.includes(v)) ? [{ id: "v1" }] : [],
          error: null,
        }),
      }),
    };
    return q;
  };
  return { from: make } as any;
}

test("a video file is served when its video record is visible to the viewer", async () => {
  (globalThis as any).Deno = { env: { get: (k: string) => (k === "SUPABASE_URL" ? BASE : undefined) } };
  assert.equal(await authorizeAnonymousRead(fakeClient([STORED]), "library-resources", PATH), true);
});

test("a video file stays hidden when no visible video record points at it", async () => {
  (globalThis as any).Deno = { env: { get: (k: string) => (k === "SUPABASE_URL" ? BASE : undefined) } };
  assert.equal(await authorizeAnonymousRead(fakeClient([]), "library-resources", PATH), false);
});

test("a visible video does not unlock a different file in the same folder", async () => {
  (globalThis as any).Deno = { env: { get: (k: string) => (k === "SUPABASE_URL" ? BASE : undefined) } };
  assert.equal(await authorizeAnonymousRead(fakeClient([STORED]), "library-resources", "user-1/other.pdf"), false);
});

test("video proxy URLs refuse unsafe paths", () => {
  assert.deepEqual(videoProxyUrls("../secret.mp4", BASE), []);
  assert.deepEqual(videoProxyUrls(PATH, BASE), [STORED]);
});
