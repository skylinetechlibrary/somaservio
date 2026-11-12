import { test } from "node:test";
import assert from "node:assert/strict";
import { classStreams, effectiveSubjectIds, isClassTaken, sameIdSet } from "./school-assignments";

const existing = [
  { id: "c1", name: "S1", class_level: null },
  { id: "c2", name: "Primary Four", class_level: "primary_four" },
];

test("a curriculum class is taken when the school has it under any spelling", () => {
  assert.equal(isClassTaken({ id: "senior_one", name: "Senior One" }, existing), true);
  assert.equal(isClassTaken({ id: "primary_four", name: "Primary Four" }, existing), true);
  assert.equal(isClassTaken({ id: "senior_two", name: "Senior Two" }, existing), false);
});

test("the class being edited does not block itself", () => {
  assert.equal(isClassTaken({ id: "senior_one", name: "Senior One" }, existing, "c1"), false);
});

test("legacy comma-joined streams split into separate streams", () => {
  assert.deepEqual(classStreams({ id: "x", name: "P2", streams: ["East, West", "east"] }), ["East", "West"]);
  assert.deepEqual(classStreams({ id: "x", name: "P2", streams: [], stream: "North" }), ["North"]);
});

test("learners without their own subjects follow the class subjects", () => {
  assert.deepEqual(effectiveSubjectIds([], ["m", "e"]), ["m", "e"]);
  assert.deepEqual(effectiveSubjectIds(["s"], ["m", "e"]), ["s"]);
  assert.equal(sameIdSet(["m", "e"], ["e", "m"]), true);
  assert.equal(sameIdSet(["m"], ["e", "m"]), false);
});
