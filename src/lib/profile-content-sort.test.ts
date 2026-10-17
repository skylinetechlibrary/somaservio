import { test } from "node:test";
import assert from "node:assert/strict";
import { sortProfileContent } from "./profile-content-sort";

const rows = [
  { id: "old", date: "2026-01-01", count: 8 },
  { id: "new", date: "2026-10-17", count: 2 },
  { id: "popular", date: "2026-06-01", count: 50 },
];
const sort = (order: "popular" | "latest" | "oldest") =>
  sortProfileContent(rows, order, (row) => row.date, (row) => row.count).map((row) => row.id);

test("Popular orders highest engagement first", () => {
  assert.deepEqual(sort("popular"), ["popular", "old", "new"]);
});
test("Latest orders newest activity first", () => {
  assert.deepEqual(sort("latest"), ["new", "popular", "old"]);
});
test("Oldest orders oldest activity first", () => {
  assert.deepEqual(sort("oldest"), ["old", "popular", "new"]);
});
test("sorting preserves source rows and breaks popularity ties by latest", () => {
  const tied = rows.map((row) => ({ ...row, count: null }));
  assert.deepEqual(sortProfileContent(tied, "popular", (row) => row.date, (row) => row.count).map((row) => row.id), ["new", "popular", "old"]);
  assert.deepEqual(rows.map((row) => row.id), ["old", "new", "popular"]);
});
test("downloads use activity date and the nested resource's popularity", () => {
  const downloads = [
    { downloaded_at: "2026-10-17", resources: { download_count: 4 } },
    { downloaded_at: "2026-01-01", resources: { download_count: 60 } },
  ];
  assert.equal(sortProfileContent(downloads, "popular", (r) => r.downloaded_at, (r) => r.resources.download_count)[0], downloads[1]);
  assert.equal(sortProfileContent(downloads, "latest", (r) => r.downloaded_at, (r) => r.resources.download_count)[0], downloads[0]);
});