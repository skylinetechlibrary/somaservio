import { test } from "node:test";
import assert from "node:assert/strict";
import { audienceCounts, normalizeAudience } from "./assessment-audience";

const learners = [
  { status: "active", learning_mode: "physical", class_name: "P.5" },
  { status: "active", learning_mode: "online", class_name: "Primary Five" },
  { status: "active", learning_mode: "online", class_name: "P5" },
  { status: "suspended", learning_mode: "physical", class_name: "P5" },
  { status: "active", learning_mode: "physical", class_name: "P6" },
];

test("counts only active learners of the chosen class, split by physical and online", () => {
  assert.deepEqual(audienceCounts(learners, ["Primary Five"]), { all: 3, physical: 1, online: 2 });
});

test("without a class choice every visible active learner is counted", () => {
  assert.deepEqual(audienceCounts(learners, null), { all: 4, physical: 2, online: 2 });
});

test("unknown audience values fall back to both learner types", () => {
  assert.equal(normalizeAudience("physical"), "physical");
  assert.equal(normalizeAudience("online"), "online");
  assert.equal(normalizeAudience(undefined), "all");
  assert.equal(normalizeAudience("everyone"), "all");
});
