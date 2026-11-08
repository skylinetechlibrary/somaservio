import { describe, expect, it } from "vitest";
import { filterPeople, personMatches } from "./live-people-search";

const people = [
  { first_name: "Jane", last_name: "Nakato", email: "jane@mail.com", phone: "+256 700 123456", learner_uid: "SK-001" },
  { first_name: "John", last_name: "Okello", email: "okello@school.ug", phone: null, learner_uid: null },
];

describe("live people search", () => {
  it("narrows by partial name while typing", () => {
    expect(filterPeople(people, "ja").map((p) => p.first_name)).toEqual(["Jane"]);
    expect(filterPeople(people, "jo").map((p) => p.first_name)).toEqual(["John"]);
  });

  it("matches partial emails case-insensitively", () => {
    expect(filterPeople(people, "OKELLO@").map((p) => p.first_name)).toEqual(["John"]);
  });

  it("matches full name across first and last name", () => {
    expect(personMatches(people[0], "jane nak")).toBe(true);
  });

  it("matches phone digits regardless of spacing", () => {
    expect(personMatches(people[0], "0700123")).toBe(false);
    expect(personMatches(people[0], "700123")).toBe(true);
  });

  it("matches learner IDs", () => {
    expect(filterPeople(people, "sk-00").map((p) => p.first_name)).toEqual(["Jane"]);
  });
});
