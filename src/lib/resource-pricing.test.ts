import { test } from "node:test";
import assert from "node:assert/strict";
import { canDownloadResource, needsCaptureProtection, parseDemoPrice, resourcePriceLabel } from "./resource-pricing";

test("free resources are tagged FREE", () => {
  assert.equal(resourcePriceLabel({ is_free: true, price: 0 }), "FREE");
});

test("paid resources show their demo price in UGX", () => {
  assert.equal(resourcePriceLabel({ is_free: false, price: 1500 }), "UGX 1,500/=");
});

test("paid resources cannot be downloaded by other users", () => {
  assert.equal(canDownloadResource({ is_free: false, price: 1000, uploader_id: "owner" }, "learner"), false);
  assert.equal(canDownloadResource({ is_free: false, price: 1000, uploader_id: "owner" }, null), false);
});

test("the uploader can still download their own paid resource", () => {
  assert.equal(canDownloadResource({ is_free: false, price: 1000, uploader_id: "owner" }, "owner"), true);
});

test("free resources stay downloadable", () => {
  assert.equal(canDownloadResource({ is_free: true, uploader_id: "owner" }, "learner"), true);
});

test("paid previews are screenshot-protected for everyone except the uploader", () => {
  assert.equal(needsCaptureProtection({ is_free: false, uploader_id: "owner" }, "learner"), true);
  assert.equal(needsCaptureProtection({ is_free: false, uploader_id: "owner" }, "owner"), false);
  assert.equal(needsCaptureProtection({ is_free: true }, "learner"), false);
});

test("turning Free off requires a positive whole demo price", () => {
  assert.ok("error" in parseDemoPrice(""));
  assert.ok("error" in parseDemoPrice("0"));
  assert.ok("error" in parseDemoPrice("12.5"));
  assert.deepEqual(parseDemoPrice("2,000"), { price: 2000 });
});
