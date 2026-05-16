export type WithOptionalId = { id?: string | number | null; _id?: string | number | null };

export const getStableId = (item: unknown): string | null => {
  if (!item || typeof item !== "object") return null;
  const record = item as WithOptionalId;
  const id = record.id ?? record._id;
  return id === undefined || id === null ? null : String(id);
};

export const dedupeById = <T extends WithOptionalId>(items: readonly T[] | null | undefined): T[] => {
  const seen = new Set<string>();
  const unique: T[] = [];

  for (const item of items || []) {
    const id = getStableId(item);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    unique.push(item);
  }

  return unique;
};

export const mergeUniqueById = <T extends WithOptionalId>(current: readonly T[], incoming: readonly T[]): T[] => {
  const merged = new Map<string, T>();
  for (const item of current) {
    const id = getStableId(item);
    if (id) merged.set(id, item);
  }
  for (const item of incoming) {
    const id = getStableId(item);
    if (id) merged.set(id, item);
  }
  return Array.from(merged.values());
};

export const stablePrimitiveKey = (prefix: string, value: string | number | null | undefined) =>
  `${prefix}-${String(value ?? "empty")}`;
