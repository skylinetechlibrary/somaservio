import { test } from "node:test";
import assert from "node:assert/strict";
import { includeDeepLinkedVideo } from "./video-deep-link";

test("a profile-only selected video survives repeated feed refreshes after liking", async () => {
  const selected = { id: "private-video", user_id: "creator", school_id: "school", likes_count: 1 };
  const feed = [{ id: "public-video", user_id: "creator", school_id: null, likes_count: 0 }];
  const load = async () => selected;
  const initial = await includeDeepLinkedVideo(feed, selected.id, load);
  selected.likes_count = 2;
  const refreshed = await includeDeepLinkedVideo(feed, selected.id, load);
  assert.deepEqual(initial.map(v => v.id), ["private-video", "public-video"]);
  assert.equal(refreshed[0].likes_count, 2);
  assert.equal(refreshed[0].user_id, "creator");
  assert.equal(refreshed[0].school_id, "school");
});
test("feed mutations during a pending lookup cannot cancel selected-video resolution", async () => {
  const feed = [{ id: "public-video", likes_count: 0 }];
  let finish: (value: { id: string; likes_count: number }) => void = () => {};
  const pending = includeDeepLinkedVideo(feed, "selected", () => new Promise(resolve => { finish = resolve; }));
  feed[0].likes_count = 1;
  finish({ id: "selected", likes_count: 4 });
  assert.deepEqual((await pending).map(v => v.id), ["selected", "public-video"]);
});
test("existing selected videos are not duplicated or fetched; unavailable videos stay unavailable", async () => {
  const feed = [{ id: "selected" }];
  assert.equal(await includeDeepLinkedVideo(feed, "selected", async () => { throw new Error("unexpected lookup"); }), feed);
  assert.equal(await includeDeepLinkedVideo(feed, null, async () => { throw new Error("unexpected lookup"); }), feed);
  assert.equal(await includeDeepLinkedVideo(feed, "denied", async () => null), feed);
});