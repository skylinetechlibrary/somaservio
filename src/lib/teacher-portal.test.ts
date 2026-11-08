import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeClassLabel, sameClass, classOptions } from "./class-labels";
import { autoScore, validateQuestions, questionsFromAiExam, visibleToLearner, markedPercentage, blankQuestion } from "./assessments";
import { rankResources } from "./teacher-resource-reco";

test("class labels typed differently count as the same class", () => {
  assert.equal(normalizeClassLabel("Primary 1"), "p1");
  assert.equal(normalizeClassLabel("P.1"), "p1");
  assert.equal(normalizeClassLabel("Primary One"), "p1");
  assert.ok(sameClass("Senior Four", "S4"));
  assert.ok(!sameClass("Primary Two", "P1"));
  assert.equal(classOptions(["Primary 1", "P1", "Primary Four"]).length, 2);
});

test("multiple choice is auto-marked; written questions wait for the teacher", () => {
  const mcq = { ...blankQuestion("mcq"), question: "2+2", options: ["3", "4"], correct_answer: 1, marks: 2 };
  const typed = { ...blankQuestion("typed"), question: "Explain", marks: 8 };
  assert.deepEqual(autoScore([mcq], [1]), { score: 2, total: 2, needsMarking: false, percentage: 100 });
  const mixed = autoScore([mcq, typed], [1, "my answer"]);
  assert.equal(mixed.score, 2);
  assert.equal(mixed.total, 10);
  assert.equal(mixed.needsMarking, true);
  assert.equal(mixed.percentage, null);
  assert.equal(markedPercentage(7, 10), 70);
  assert.equal(markedPercentage(15, 10), 100);
});

test("questions need text, marks and a valid correct option", () => {
  assert.equal(validateQuestions([blankQuestion("mcq")]).length, 3);
  assert.equal(validateQuestions([{ ...blankQuestion("typed"), question: "Describe" }]).length, 0);
});

test("AI exam JSON becomes editable questions of each kind", () => {
  const raw = 'Here: {"sections":[{"type":"mcq","questions":[{"question":"Q1","options":["a","b"],"correct":1,"marks":1}]},{"type":"structured","questions":[{"question":"Q2","parts":[{"part":"a","question":"x","answer":"y","marks":3}]}]},{"type":"essay","questions":[{"question":"Q3","guideline":"g","marks":10}]}]}';
  const qs = questionsFromAiExam(raw);
  assert.deepEqual(qs.map((q) => q.kind), ["mcq", "structured", "typed"]);
  assert.equal(qs[0].correct_answer, 1);
  assert.equal(qs[1].marks, 3);
  assert.deepEqual(questionsFromAiExam("not json"), []);
});

test("learners only see assessments for their own class or the whole school", () => {
  assert.ok(visibleToLearner({ class_name: null, quiz_type: "assignment" }, "P1", normalizeClassLabel));
  assert.ok(visibleToLearner({ class_name: "Primary One", quiz_type: "exam" }, "P.1", normalizeClassLabel));
  assert.ok(!visibleToLearner({ class_name: "Primary Two", quiz_type: "exam" }, "P1", normalizeClassLabel));
});

test("resource recommendations favour subjects taught and skip own or seen items", () => {
  const rows = [
    { id: "a", title: "A", subject: "Biology", class_level: null, download_count: 1000 },
    { id: "b", title: "B", subject: "Mathematics", class_level: null, download_count: 0 },
    { id: "c", title: "C", subject: "Mathematics", class_level: null, owner_id: "me" },
    { id: "d", title: "D", subject: "Mathematics", class_level: null },
  ];
  const ranked = rankResources(rows, {
    userId: "me", subjects: ["Mathematics"], classes: [], activitySubjects: [], seenIds: new Set(["d"]),
  });
  assert.deepEqual(ranked.map((r) => r.id), ["b", "a"]);
});
