import { test } from "node:test";
import assert from "node:assert/strict";
import { filterPeople, personMatches } from "./live-people-search";

const people = [
  { first_name: "Jane", last_name: "Nakato", email: "jane@mail.com", phone: "+256 700 123456", learner_uid: "SK-001" },
  { first_name: "John", last_name: "Okello", email: "okello@school.ug", phone: null, learner_uid: null },
];

const names = (q: string) => filterPeople(people, q).map((p) => p.first_name);

test("narrows by partial name while typing", () => {
  assert.deepEqual(names("ja"), ["Jane"]);
  assert.deepEqual(names("jo"), ["John"]);
});

test("matches partial emails case-insensitively", () => {
  assert.deepEqual(names("OKELLO@"), ["John"]);
});

test("matches full name across first and last name", () => {
  assert.equal(personMatches(people[0], "jane nak"), true);
});

test("matches phone digits regardless of spacing", () => {
  assert.equal(personMatches(people[0], "700123"), true);
});

test("matches learner IDs", () => {
  assert.deepEqual(names("sk-00"), ["Jane"]);
});
