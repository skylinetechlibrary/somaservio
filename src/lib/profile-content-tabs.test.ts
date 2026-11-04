import { test } from "node:test";
import assert from "node:assert/strict";
import { populatedProfileTabs, normalizeProfileTabOrder, orderProfileTabs } from "./profile-content-tabs";
test("content menus omit categories with no content", () => {
  assert.deepEqual(populatedProfileTabs({ jobs: 2, goods: 0, courses: 1, services: 0 }), ["jobs", "courses"]);
});
test("all four categories appear when populated", () => {
  assert.deepEqual(populatedProfileTabs({ jobs: 1, goods: 1, courses: 1, services: 1 }), ["jobs", "goods", "courses", "services"]);
});
test("profile default order matches Overview Resources Videos Courses Jobs Goods Services", () => {
  assert.deepEqual(normalizeProfileTabOrder(null).slice(0, 7), ["overview", "resources", "videos", "courses", "jobs", "goods", "services"]);
});
test("custom order applies without adding unavailable content", () => {
  const items = [{ value: "resources" }, { value: "courses" }, { value: "videos" }];
  assert.deepEqual(orderProfileTabs(items, ["courses", "videos", "resources"]).map((item) => item.value), ["courses", "videos", "resources"]);
  assert.deepEqual(items.map((item) => item.value), ["resources", "courses", "videos"]);
});
test("invalid and duplicate preferences cannot remove default tabs", () => {
  assert.deepEqual(normalizeProfileTabOrder(["videos", "videos", "admin", null]), ["videos", "overview", "resources", "courses", "jobs", "goods", "services", "downloads", "saved"]);
});