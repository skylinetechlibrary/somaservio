import { test } from "node:test";
import assert from "node:assert/strict";
import { commentThreads, removeCommentThread } from "./video-comment-threads";

const rows = [
  { id: "comment", parent_id: null },
  { id: "reply", parent_id: "comment" },
  { id: "reply-to-reply", parent_id: "reply" },
  { id: "another", parent_id: null },
];
test("reply counts include replies to replies without displaying them as root comments", () => {
  const threads = commentThreads(rows);
  assert.equal(threads.length, 2);
  assert.deepEqual(threads[0].replies.map(reply => reply.id), ["reply", "reply-to-reply"]);
  assert.equal(threads[1].replies.length, 0);
});
test("deleting a comment removes all its replies but preserves unrelated comments", () => {
  assert.deepEqual(removeCommentThread(rows, "comment"), [rows[3]]);
  assert.deepEqual(removeCommentThread(rows, "reply"), [rows[0], rows[3]]);
});
test("hidden comments and orphan or cyclic replies do not appear as valid threads", () => {
  const threads = commentThreads([...rows, { id: "hidden", parent_id: "comment", is_hidden: true }, { id: "orphan", parent_id: "missing" }, { id: "cycle", parent_id: "cycle" }]);
  assert.equal(threads[0].replies.length, 2);
});