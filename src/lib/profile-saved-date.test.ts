import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSavedDate } from "./profile-saved-date";

const now = new Date(2026, 10, 7, 12);
test("bookmarks saved on the current calendar day show Today", () => {
  assert.equal(formatSavedDate(new Date(2026, 10, 7, 1).toISOString(), now), "Today");
});
test("bookmarks saved the previous calendar day show Yesterday", () => {
  assert.equal(formatSavedDate(new Date(2026, 10, 6, 23).toISOString(), now), "Yesterday");
});
test("recent bookmarks show the weekday", () => {
  assert.equal(formatSavedDate(new Date(2026, 10, 5, 12).toISOString(), now), "Thursday");
});
test("older bookmarks show ordinal day and month", () => {
  assert.equal(formatSavedDate(new Date(2026, 10, 4, 12).toISOString(), new Date(2026, 10, 12, 12)), "4th November");
});
test("missing bookmark timestamps do not invent a date", () => {
  assert.equal(formatSavedDate(null, now), "");
  assert.equal(formatSavedDate("invalid", now), "");
});