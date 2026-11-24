import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateSession, metaForUser } from "./session-policy";

const DAY = 24 * 60 * 60 * 1000;
const t0 = 1_700_000_000_000;

test("active session under 30 days stays valid", () => {
  assert.equal(evaluateSession({ userId: "u", startedAt: t0, lastActivity: t0 + 29 * DAY }, t0 + 29 * DAY + 1000), "ok");
});
test("session ends at 30 days even when active", () => {
  assert.equal(evaluateSession({ userId: "u", startedAt: t0, lastActivity: t0 + 30 * DAY - 1 }, t0 + 30 * DAY), "max_lifetime");
});
test("session ends after 7 days of inactivity", () => {
  assert.equal(evaluateSession({ userId: "u", startedAt: t0, lastActivity: t0 }, t0 + 7 * DAY), "inactive");
  assert.equal(evaluateSession({ userId: "u", startedAt: t0, lastActivity: t0 }, t0 + 7 * DAY - 1), "ok");
});
test("a different user starts a fresh session clock", () => {
  const m = metaForUser({ userId: "a", startedAt: t0, lastActivity: t0 }, "b", t0 + 5 * DAY);
  assert.deepEqual(m, { userId: "b", startedAt: t0 + 5 * DAY, lastActivity: t0 + 5 * DAY });
  assert.equal(metaForUser(m, "b", t0 + 6 * DAY).startedAt, t0 + 5 * DAY);
});
