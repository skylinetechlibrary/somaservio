/**
 * Mirrors the database `normalize_class_label` function so class names typed
 * differently ("Primary 1", "P.1", "Primary One") are treated as one class.
 */
const WORDS: Array<[RegExp, string]> = [
  [/\bprimary\b/g, "p"],
  [/\bsenior\b/g, "s"],
  [/\bone\b/g, "1"],
  [/\btwo\b/g, "2"],
  [/\bthree\b/g, "3"],
  [/\bfour\b/g, "4"],
  [/\bfive\b/g, "5"],
  [/\bsix\b/g, "6"],
  [/\bseven\b/g, "7"],
];

export function normalizeClassLabel(label?: string | null): string {
  let t = (label ?? "").toLowerCase();
  for (const [re, rep] of WORDS) t = t.replace(re, rep);
  return t.replace(/[^a-z0-9]/g, "");
}

export const sameClass = (a?: string | null, b?: string | null) => {
  const x = normalizeClassLabel(a);
  return x !== "" && x === normalizeClassLabel(b);
};

/** Distinct class options, grouping spelling variants under the first label seen. */
export function classOptions(labels: Array<string | null | undefined>): Array<{ key: string; label: string }> {
  const seen = new Map<string, string>();
  for (const l of labels) {
    const key = normalizeClassLabel(l);
    if (key && !seen.has(key)) seen.set(key, (l ?? "").trim());
  }
  return Array.from(seen, ([key, label]) => ({ key, label })).sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { numeric: true }),
  );
}
