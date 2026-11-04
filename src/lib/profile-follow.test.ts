import { test } from "node:test";
import assert from "node:assert/strict";
import { followAction, followCountDelta } from "./profile-follow";

test("visitors must login before follow actions", () => {
  assert.equal(followAction(undefined, "member"), "login");
});
test("a user cannot follow themselves", () => {
  assert.equal(followAction("member", "member"), "self");
});
test("signed-in users can follow another member", () => {
  assert.equal(followAction("viewer", "member"), "allowed");
});
test("following adds one follower immediately", () => {
  assert.equal(followCountDelta(false, true), 1);
});
test("unfollowing removes one follower immediately", () => {
  assert.equal(followCountDelta(true, false), -1);
});
test("repeated follow state does not duplicate counts", () => {
  assert.equal(followCountDelta(true, true), 0);
});