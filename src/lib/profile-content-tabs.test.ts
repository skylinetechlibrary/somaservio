import { test } from "node:test";
import assert from "node:assert/strict";
import { populatedProfileTabs } from "./profile-content-tabs";
test("content menus omit categories with no content", () => {
  assert.deepEqual(populatedProfileTabs({ jobs: 2, goods: 0, courses: 1, services: 0 }), ["jobs", "courses"]);
});
test("all four categories appear when populated", () => {
  assert.deepEqual(populatedProfileTabs({ jobs: 1, goods: 1, courses: 1, services: 1 }), ["jobs", "goods", "courses", "services"]);
});