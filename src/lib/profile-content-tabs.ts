export const populatedProfileTabs = (counts: Record<string, number>) =>
  ["jobs", "goods", "courses", "services"].filter((key) => (counts[key] || 0) > 0);

export const DEFAULT_PROFILE_TAB_ORDER = ["overview", "resources", "videos", "courses", "jobs", "goods", "services", "downloads", "saved"];

export function normalizeProfileTabOrder(value: unknown): string[] {
  const custom = Array.isArray(value) ? value.filter((key): key is string => typeof key === "string" && DEFAULT_PROFILE_TAB_ORDER.includes(key)) : [];
  return [...new Set([...custom, ...DEFAULT_PROFILE_TAB_ORDER])];
}

export function orderProfileTabs<T extends { value: string }>(items: T[], order: unknown): T[] {
  const normalized = normalizeProfileTabOrder(order);
  return [...items].sort((a, b) => normalized.indexOf(a.value) - normalized.indexOf(b.value));
}