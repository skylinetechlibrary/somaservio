import { sameClass } from "@/lib/class-labels";

/**
 * Pure helpers that map a school's own class to the SOMA admin curriculum
 * (curriculum_classes → subjects → syllabus themes/topics) for teacher
 * assignment and exam forms. Nothing here is tied to one country.
 */

export interface CurriculumClassLite {
  id: string;
  curriculum_id: string;
  code: string | null;
  name: string;
  legacy_class_level: string | null;
}

export interface SchoolClassLite {
  id: string;
  name: string;
  class_level?: string | null;
  curriculum_id?: string | null;
  curriculum_class_id?: string | null;
}

const spaced = (v?: string | null) => (v ?? "").replace(/_/g, " ");

const matches = (sc: SchoolClassLite, cc: CurriculumClassLite) => {
  const level = sc.class_level?.trim();
  if (level && (cc.legacy_class_level === level || cc.code === level)) return true;
  return (
    sameClass(sc.name, cc.name) ||
    sameClass(sc.name, spaced(cc.code)) ||
    sameClass(sc.name, spaced(cc.legacy_class_level))
  );
};

/**
 * Curriculum classes that correspond to a school class. A direct link wins;
 * otherwise the class's own curriculum, then the school's configured
 * curricula, then every active curriculum are searched by level and name.
 */
export function matchCurriculumClasses(
  sc: SchoolClassLite,
  all: CurriculumClassLite[],
  schoolCurriculumIds: string[] = [],
): CurriculumClassLite[] {
  if (sc.curriculum_class_id) {
    const direct = all.filter((c) => c.id === sc.curriculum_class_id);
    if (direct.length) return direct;
  }
  const pools: CurriculumClassLite[][] = [];
  if (sc.curriculum_id) pools.push(all.filter((c) => c.curriculum_id === sc.curriculum_id));
  if (schoolCurriculumIds.length) pools.push(all.filter((c) => schoolCurriculumIds.includes(c.curriculum_id)));
  pools.push(all);
  for (const pool of pools) {
    const found = pool.filter((c) => matches(sc, c));
    if (found.length) return found;
  }
  return [];
}

export interface NamedOption {
  /** Display name; options with the same name (any case) are merged. */
  name: string;
  /** Underlying syllabus ids across the merged rows. */
  ids: string[];
  order: number;
}

/** Merges rows that share a name so one option covers every class level. */
export function groupByName(
  rows: Array<{ name?: string | null; id?: string | null; order?: number | null }>,
): NamedOption[] {
  const map = new Map<string, NamedOption>();
  for (const r of rows) {
    const name = (r.name ?? "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = map.get(key);
    const order = r.order ?? 0;
    if (existing) {
      if (r.id && !existing.ids.includes(r.id)) existing.ids.push(r.id);
      existing.order = Math.min(existing.order, order);
    } else {
      map.set(key, { name, ids: r.id ? [r.id] : [], order });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

/** Toggles every topic on, or clears them when all are already selected. */
export function toggleAll(selected: string[], all: string[]): string[] {
  const everything = all.length > 0 && all.every((n) => selected.includes(n));
  return everything ? [] : [...all];
}

/** Stored topic text: the chosen topic names, comma separated. */
export function topicText(selected: string[], custom = ""): string | null {
  const names = selected.length ? selected : custom.trim() ? [custom.trim()] : [];
  return names.length ? names.join(", ") : null;
}

/** A single id only when exactly one option with exactly one id is chosen. */
export function singleId(options: NamedOption[], selectedNames: string[]): string | null {
  if (selectedNames.length !== 1) return null;
  const opt = options.find((o) => o.name === selectedNames[0]);
  return opt && opt.ids.length === 1 ? opt.ids[0] : null;
}
