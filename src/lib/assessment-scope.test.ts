import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { groupByName, matchCurriculumClasses, singleId, toggleAll, topicText } from "./assessment-scope";
import { pickResourceRecommendations } from "./teacher-resource-reco";

const uganda = "cur-ug";
const cambridge = "cur-cam";
const CC = [
  { id: "ug-p1", curriculum_id: uganda, code: "primary_one", name: "Primary One", legacy_class_level: "primary_one" },
  { id: "ug-s1", curriculum_id: uganda, code: "senior_one", name: "Senior One", legacy_class_level: "senior_one" },
  { id: "cam-y1", curriculum_id: cambridge, code: "stage_1", name: "Year One (3-4)", legacy_class_level: null },
  { id: "cam-ps1", curriculum_id: cambridge, code: "primary_stage_1", name: "Primary Stage 1", legacy_class_level: null },
];

describe("matching a school class to its curriculum", () => {
  it("uses the class's direct curriculum link first", () => {
    assert.deepEqual(matchCurriculumClasses({ id: "c", name: "Anything", curriculum_class_id: "cam-ps1" }, CC).map((c) => c.id), ["cam-ps1"]);
  });

  it("matches short and long class names (S1 = Senior One, P.1 = Primary One)", () => {
    assert.deepEqual(matchCurriculumClasses({ id: "c", name: "S1" }, CC).map((c) => c.id), ["ug-s1"]);
    assert.deepEqual(matchCurriculumClasses({ id: "c", name: "P.1" }, CC).map((c) => c.id), ["ug-p1"]);
  });

  it("works for other countries' curricula, limited to the school's curricula", () => {
    assert.deepEqual(matchCurriculumClasses({ id: "c", name: "Primary Stage 1" }, CC, [cambridge]).map((c) => c.id), ["cam-ps1"]);
  });

  it("returns nothing when no curriculum class matches", () => {
    assert.deepEqual(matchCurriculumClasses({ id: "c", name: "Robotics Club" }, CC), []);
  });
});

describe("assignment and exam topic selection", () => {
  it("merges subjects with the same name across classes", () => {
    const merged = groupByName([
      { name: "Mathematics", id: "a" },
      { name: "mathematics", id: "b" },
      { name: "English", id: null },
    ]);
    assert.deepEqual(merged.find((s) => s.name === "Mathematics")?.ids, ["a", "b"]);
    assert.deepEqual(merged.find((s) => s.name === "English")?.ids, []);
  });

  it("All selects every topic, and pressing it again clears them", () => {
    const all = ["Fractions", "Decimals", "Sets"];
    assert.deepEqual(toggleAll(["Sets"], all), all);
    assert.deepEqual(toggleAll(all, all), []);
  });

  it("stores several chosen topics together", () => {
    assert.equal(topicText(["Fractions", "Decimals"]), "Fractions, Decimals");
    assert.equal(topicText([], "  Algebra "), "Algebra");
    assert.equal(topicText([]), null);
  });

  it("links a single topic id only when exactly one topic is chosen", () => {
    const opts = groupByName([{ name: "Fractions", id: "t1" }, { name: "Sets", id: "t2" }]);
    assert.equal(singleId(opts, ["Fractions"]), "t1");
    assert.equal(singleId(opts, ["Fractions", "Sets"]), null);
  });
});

describe("resource recommendation filters", () => {
  const signals = { userId: "me", subjects: ["Mathematics"], classes: [], activitySubjects: [], seenIds: new Set(["seen"]) };
  const rows = [
    { id: "r1", title: "A", subject: "Mathematics", class_level: null, owner_id: "friend", created_at: "2026-01-01" },
    { id: "r2", title: "B", subject: "English", class_level: null, owner_id: "colleague", created_at: "2026-03-01" },
    { id: "mine", title: "C", subject: "Mathematics", class_level: null, owner_id: "me", created_at: "2026-04-01" },
    { id: "seen", title: "D", subject: "Mathematics", class_level: null, owner_id: "friend", created_at: "2026-05-01" },
  ];
  const sources = { following: new Set(["friend"]), teachers: new Set(["colleague"]) };

  it("My subjects only shows subjects the teacher teaches", () => {
    assert.deepEqual(pickResourceRecommendations(rows, signals, "subjects", sources).map((r) => r.id), ["r1"]);
  });

  it("Following and Teachers show only those people's uploads, never own or already-seen ones", () => {
    assert.deepEqual(pickResourceRecommendations(rows, signals, "following", sources).map((r) => r.id), ["r1"]);
    assert.deepEqual(pickResourceRecommendations(rows, signals, "teachers", sources).map((r) => r.id), ["r2"]);
  });

  it("Discover lists the newest unseen resources first", () => {
    assert.deepEqual(pickResourceRecommendations(rows, signals, "discovery", sources).map((r) => r.id), ["r2", "r1"]);
  });
});
