import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assessmentClassTargets, visibleToLearner } from "./assessments";

const norm = (s?: string | null) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const P5 = { id: "c5", name: "P5" };
const P6 = { id: "c6", name: "P6" };

describe("assessment class targets", () => {
  it("'All my classes' saves one copy per assigned class, none school-wide", () => {
    const targets = assessmentClassTargets(null, [P5, P6]);
    assert.deepEqual(targets, [P5, P6]);
    assert.ok(targets.every((c) => c !== null));
  });

  it("a P1 learner cannot see work set for 'All my classes' by a P5/P6 teacher", () => {
    const rows = assessmentClassTargets(null, [P5, P6]).map((c) => ({ class_name: c?.name ?? null, quiz_type: "quiz" }));
    assert.equal(rows.some((r) => visibleToLearner(r, "P1", norm)), false);
    assert.equal(rows.some((r) => visibleToLearner(r, "P5", norm)), true);
  });

  it("a chosen class gets only that class", () => {
    assert.deepEqual(assessmentClassTargets(P6, [P5, P6]), [P6]);
  });

  it("a teacher with no assigned classes sets whole-school work", () => {
    assert.deepEqual(assessmentClassTargets(null, []), [null]);
  });
});
