import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignmentsFromLegacy, parseAssignments, streamsOverlap, subjectTakenBy, upsertAssignment, removeAssignment,
} from "./teacher-class-assignments";

const others = [{ key: "emp:1", who: "Alice", assignments: [{ class_id: "p5", streams: ["East"], subject_ids: ["maths"] }] }];

test("a subject is taken when another teacher has it in the same class on an overlapping stream", () => {
  assert.equal(subjectTakenBy("p5", "maths", ["East"], others), "Alice");
  assert.equal(subjectTakenBy("p5", "maths", [], others), "Alice", "whole class overlaps every stream");
  assert.equal(subjectTakenBy("p5", "maths", ["West"], others), null);
  assert.equal(subjectTakenBy("p5", "english", ["East"], others), null);
  assert.equal(subjectTakenBy("p6", "maths", ["East"], others), null);
});

test("streams overlap when either side covers the whole class", () => {
  assert.equal(streamsOverlap([], ["East"]), true);
  assert.equal(streamsOverlap(["east"], ["East"]), true);
  assert.equal(streamsOverlap(["West"], ["East"]), false);
});

test("saving a class again replaces it instead of adding a duplicate", () => {
  let list = upsertAssignment([], { class_id: "p5", streams: [], subject_ids: ["maths"] });
  list = upsertAssignment(list, { class_id: "p6", streams: [], subject_ids: ["sci"] });
  list = upsertAssignment(list, { class_id: "p5", streams: ["East"], subject_ids: ["eng"] });
  assert.deepEqual(list.map((a) => [a.class_id, a.streams, a.subject_ids]), [["p5", ["East"], ["eng"]], ["p6", [], ["sci"]]]);
  assert.deepEqual(removeAssignment(list, "p5").map((a) => a.class_id), ["p6"]);
});

test("older flat lists become per-class assignments limited to each class's streams and subjects", () => {
  const classes = [
    { id: "p5", name: "Primary Five", streams: ["East, West"], subject_ids: ["maths", "eng"] },
    { id: "p6", name: "Primary Six", streams: [], subject_ids: ["maths", "sci"] },
  ];
  const subjects = [{ id: "maths", name: "Mathematics" }, { id: "eng", name: "English" }, { id: "sci", name: "Science" }];
  const out = assignmentsFromLegacy(["P5", "Primary Six", "Primary Seven"], ["west"], ["Mathematics", "Science"], classes, subjects);
  assert.deepEqual(out.map((a) => [a.class_id, a.streams, a.subject_ids]), [["p5", ["West"], ["maths"]], ["p6", [], ["maths", "sci"]]]);
});

test("stored assignments are read defensively", () => {
  assert.deepEqual(parseAssignments(null), []);
  assert.deepEqual(parseAssignments([{ class_id: "p5", streams: ["East", 3], subject_ids: "x" }, { nope: 1 }]), [
    { class_id: "p5", class_name: undefined, streams: ["East"], subject_ids: [], subjects: [] },
  ]);
});
