import { test } from "node:test";
import assert from "node:assert/strict";
import { buildResourceReport, portalResourceMenu } from "./portal-resource-menu";

const paid = { is_free: false, price: 5000, uploader_id: "owner" };
const free = { is_free: true, uploader_id: "owner" };

test("paid resources show Buy resource instead of Download for other teachers", () => {
  for (const tab of ["all", "mine", "school", "recommended"] as const) {
    assert.equal(portalResourceMenu(tab, paid, "teacher", true).download, "buy");
  }
});

test("the uploader of a paid resource still gets Download", () => {
  assert.equal(portalResourceMenu("mine", paid, "owner", true).download, "download");
});

test("free resources keep Download", () => {
  assert.equal(portalResourceMenu("recommended", free, "teacher", true).download, "download");
});

test("All, My uploads and School have no Report option", () => {
  for (const tab of ["all", "mine", "school"] as const) {
    assert.equal(portalResourceMenu(tab, free, "teacher", true).showReport, false);
  }
});

test("Recommended resources by someone else can be reported", () => {
  assert.equal(portalResourceMenu("recommended", free, "teacher", true).showReport, true);
  assert.equal(portalResourceMenu("recommended", free, "owner", true).showReport, false);
});

test("likes are count-only on All, My uploads and School, and a toggle on Recommended", () => {
  for (const tab of ["all", "mine", "school"] as const) {
    assert.equal(portalResourceMenu(tab, free, "teacher", true).like, "count");
  }
  assert.equal(portalResourceMenu("recommended", free, "teacher", true).like, "toggle");
});

test("school-only files have no likes or saving", () => {
  const m = portalResourceMenu("school", free, "teacher", false);
  assert.equal(m.like, "hidden");
  assert.equal(m.canSave, false);
});

test("resource reports go to the shared feedback records", () => {
  assert.deepEqual(buildResourceReport({ id: "r1", uploader_id: "owner" }, "teacher", "  wrong file "), {
    content_type: "resource",
    content_id: "r1",
    creator_id: "owner",
    user_id: "teacher",
    feedback: "reported",
    reason: "wrong file",
  });
});
