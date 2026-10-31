import { test } from "node:test";
import assert from "node:assert/strict";
import { fitPdfPages, nextPdfPage } from "./pdf-preview-layout";

test("portrait single page fits height and uses the maximum available size", () => {
  const fit = fitPdfPages(900, 600, [2 / 3]);
  assert.equal(fit.height, 600);
  assert.equal(fit.widths[0], 400);
});
test("two complete pages and their gap fit without scrolling", () => {
  const fit = fitPdfPages(600, 800, [2 / 3, 2 / 3]);
  assert.equal(fit.widths[0] + fit.widths[1] + 12, 600);
  assert.ok(fit.height <= 800);
});
test("landscape page fits a narrow phone without a minimum-width overflow", () => {
  const fit = fitPdfPages(288, 500, [1.5]);
  assert.equal(fit.widths[0], 288);
  assert.equal(fit.height, 192);
});
test("single-page previous navigation never skips a page", () => {
  assert.equal(nextPdfPage(4, 6, false, "prev"), 3);
});
test("spread navigation preserves the single cover and final page", () => {
  assert.equal(nextPdfPage(1, 4, true, "next"), 2);
  assert.equal(nextPdfPage(2, 4, true, "next"), 4);
  assert.equal(nextPdfPage(4, 4, true, "prev"), 2);
});