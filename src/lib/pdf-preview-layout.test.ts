import { test } from "node:test";
import assert from "node:assert/strict";
import { fitPdfPages, nextPdfPage, pdfRenderPlan, pdfRenderZoom, MAX_TOUCH_PDF_CANVAS_PIXELS } from "./pdf-preview-layout";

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
test("pages are drawn at the screen's real pixel density, including 3x phones", () => {
  const plan = pdfRenderPlan({ cssWidth: 390, pageWidth: 595, pageHeight: 842, devicePixelRatio: 3 });
  assert.equal(plan.width, 1170);
  assert.equal(plan.height, Math.floor(390 * (842 / 595) * 3));
});
test("fractional desktop scaling such as 125% is honoured", () => {
  const plan = pdfRenderPlan({ cssWidth: 600, pageWidth: 595, pageHeight: 842, devicePixelRatio: 1.25 });
  assert.equal(plan.width, 750);
});
test("zooming in raises the drawing resolution instead of stretching the page", () => {
  const plain = pdfRenderPlan({ cssWidth: 500, pageWidth: 595, pageHeight: 842, devicePixelRatio: 1 });
  const zoomed = pdfRenderPlan({ cssWidth: 500, pageWidth: 595, pageHeight: 842, devicePixelRatio: 1, zoom: 2 });
  assert.equal(zoomed.width, plain.width * 2);
});
test("very large zoomed pages stay within the browser canvas limit", () => {
  const plan = pdfRenderPlan({ cssWidth: 900, pageWidth: 595, pageHeight: 842, devicePixelRatio: 3, zoom: 3, maxPixels: MAX_TOUCH_PDF_CANVAS_PIXELS });
  assert.ok(plan.width * plan.height <= MAX_TOUCH_PDF_CANVAS_PIXELS);
  assert.ok(plan.width > 900);
});
test("zoom-out never renders below the screen resolution and zoom is quantised", () => {
  assert.equal(pdfRenderZoom(0.5), 1);
  assert.equal(pdfRenderZoom(1.6), 1.75);
  assert.equal(pdfRenderZoom(5), 3);
});
