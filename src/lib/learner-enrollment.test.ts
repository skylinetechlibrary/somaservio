import { test } from "node:test";
import assert from "node:assert/strict";
import { enrollmentGroup, hasPendingChange, relationshipLabel, statusLabel, canOpenSchool } from "./learner-enrollment";

test("online learners are listed separately from physical learners", () => {
  assert.equal(enrollmentGroup({ status: "active", learning_mode: "online" }), "online");
  assert.equal(enrollmentGroup({ status: "active", learning_mode: "physical" }), "physical");
  assert.equal(enrollmentGroup({ status: "suspended", learning_mode: "online" }), "online");
});

test("pending, former and declined rows go to the right place", () => {
  assert.equal(enrollmentGroup({ status: "pending_request", learning_mode: "online" }), "pending");
  assert.equal(enrollmentGroup({ status: "left", learning_mode: "physical" }), "former");
  assert.equal(enrollmentGroup({ status: "graduated" }), "former");
  assert.equal(enrollmentGroup({ status: "rejected" }), "hidden");
});

test("an online learner asking to become physical keeps their place and shows as pending", () => {
  const row = { status: "active", learning_mode: "online", requested_mode: "physical" };
  assert.equal(enrollmentGroup(row), "online");
  assert.equal(hasPendingChange(row), true);
  assert.equal(statusLabel(row), "Physical Learner request pending");
});

test("a learner who left physically and asked to stay online is labelled as such", () => {
  assert.equal(statusLabel({ status: "pending_request", learning_mode: "physical", requested_mode: "online" }), "Online continuation pending");
});

test("relationship labels match My Learning", () => {
  assert.equal(relationshipLabel({ status: "active", learning_mode: "physical", class_name: "S4" }), "Physical Learner — S4");
  assert.equal(relationshipLabel({ status: "active", learning_mode: "online" }), "Online Learner");
  assert.equal(canOpenSchool({ status: "active" }), true);
  assert.equal(canOpenSchool({ status: "pending_request" }), false);
  assert.equal(canOpenSchool({ status: "ended" }), false);
});
