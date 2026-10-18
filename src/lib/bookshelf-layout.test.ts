import { test } from "node:test";
import assert from "node:assert/strict";
import { groupShelfBooks, shelfNeedsScroll } from "./bookshelf-layout";

test("three shelf rows do not enable scrolling", () => {
  assert.equal(shelfNeedsScroll(3), false);
});
test("more than three shelf rows enable scrolling", () => {
  assert.equal(shelfNeedsScroll(4), true);
});
test("changing capacity keeps every book once in its existing order", () => {
  const books = ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "Video", "Work"];
  assert.deepEqual(groupShelfBooks(books, 3).flat(), books);
  assert.deepEqual(groupShelfBooks(books, 4), [books.slice(0, 4), books.slice(4, 8), ["Work"]]);
});