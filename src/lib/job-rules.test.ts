import { test } from "node:test";
import assert from "node:assert/strict";
import { buildJobReport, isJobClosed, jobDeadlineCutoff, jobDeadlineForStorage, jobApplicationState } from "./job-rules";

test("authenticated posters never get an Apply action on their own job", () => {
  assert.equal(jobApplicationState("poster-1", "poster-1", false), "owner");
  assert.equal(jobApplicationState("poster-1", "poster-1", true), "owner");
});
test("an authenticated existing applicant gets the applied state", () => {
  assert.equal(jobApplicationState("poster-1", "applicant-1", true), "applied");
});
test("another user who has not applied keeps the normal Apply action", () => {
  assert.equal(jobApplicationState("poster-1", "applicant-2", false), "eligible");
  assert.equal(jobApplicationState("poster-1", null, true), "eligible");
});

test("October 30 date-only and legacy midnight deadlines remain open for the whole last day", () => {
  for (const deadline of ["2026-10-30", "2026-10-30T00:00:00+00:00"]) {
    assert.equal(isJobClosed(deadline, Date.parse("2026-10-30T12:00:00Z")), false);
    assert.equal(isJobClosed(deadline, Date.parse("2026-10-30T23:59:59.999Z")), false);
    assert.equal(isJobClosed(deadline, Date.parse("2026-10-31T00:00:00Z")), true);
    assert.equal(jobDeadlineCutoff(deadline), Date.parse("2026-10-30T23:59:59.999Z"));
  }
});
test("new date-picker deadlines store the end of the chosen day and survive editing", () => {
  assert.equal(jobDeadlineForStorage("2026-10-30"), "2026-10-30T23:59:59.999Z");
  assert.equal(jobDeadlineForStorage("2026-10-30T23:59:59.999Z".slice(0, 10)), "2026-10-30T23:59:59.999Z");
});
test("explicit timed deadlines are preserved; absent deadlines do not close jobs", () => {
  assert.equal(jobDeadlineCutoff("2026-10-30T15:00:00Z"), Date.parse("2026-10-30T15:00:00Z"));
  assert.equal(isJobClosed("2026-10-30T15:00:00Z", Date.parse("2026-10-30T15:00:01Z")), true);
  assert.equal(isJobClosed(null), false);
  assert.equal(jobDeadlineForStorage(""), null);
});
test("job reports use the supported reported category and preserve the reporter, job, creator and explanation", () => {
  assert.deepEqual(buildJobReport({ id: "job-1", user_id: "employer-1" }, "applicant-1", "  Misleading salary  "), {
    content_type: "job", content_id: "job-1", creator_id: "employer-1", user_id: "applicant-1",
    feedback: "reported", reason: "Misleading salary",
  });
  assert.equal(buildJobReport({ id: "job-1", user_id: null }, "applicant-1", "x".repeat(1001)).reason.length, 1000);
});