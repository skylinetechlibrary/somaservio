/**
 * Instant, client-side narrowing of already-fetched people results while the
 * school owner keeps typing. The server search remains the source of truth;
 * this only makes the list react on every keystroke.
 */
export type SearchablePerson = {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  learner_uid?: string | null;
};

export const LIVE_SEARCH_MIN_CHARS = 2;

const norm = (v: string | null | undefined) => (v ?? "").toLowerCase();

export function personMatches(person: SearchablePerson, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const fullName = `${norm(person.first_name)} ${norm(person.last_name)}`.trim();
  const digits = q.replace(/\D/g, "");
  const phone = norm(person.phone);
  return (
    fullName.includes(q) ||
    norm(person.email).includes(q) ||
    norm(person.learner_uid).includes(q) ||
    phone.includes(q) ||
    (digits.length >= 3 && phone.replace(/\D/g, "").includes(digits))
  );
}

export function filterPeople<T extends SearchablePerson>(people: T[], query: string): T[] {
  return people.filter((p) => personMatches(p, query));
}
