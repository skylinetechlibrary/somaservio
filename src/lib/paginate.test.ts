import { test } from "node:test";
import assert from "node:assert/strict";
import { paginate } from "./paginate";

const list = Array.from({ length: 14 }, (_, i) => i + 1);

test("returns the requested page of 6 items", () => {
  const p = paginate(list, 2, 6);
  assert.deepEqual(p.items, [7, 8, 9, 10, 11, 12]);
  assert.equal(p.totalPages, 3);
  assert.deepEqual([p.from, p.to], [7, 12]);
});

test("returns the shorter last page", () => {
  assert.deepEqual(paginate(list, 3, 6).items, [13, 14]);
});

test("clamps pages past the end to the last page", () => {
  assert.equal(paginate(list, 9, 6).page, 3);
});

test("treats an empty list as one empty page", () => {
  const p = paginate([], 1, 6);
  assert.equal(p.totalPages, 1);
  assert.deepEqual(p.items, []);
  assert.deepEqual([p.from, p.to], [0, 0]);
});
