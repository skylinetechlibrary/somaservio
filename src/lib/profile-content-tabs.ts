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

export function profileTabCapacity(width: number): number {
  return width < 640 ? 5 : Math.max(5, Math.floor((width - 64) / 98));
}

export function moveProfileTab(order: string[], value: string, position: number): string[] {
  const from = order.indexOf(value);
  if (from < 0 || !Number.isInteger(position) || position < 1 || position > order.length) return [...order];
  const next = order.filter((key) => key !== value);
  next.splice(position - 1, 0, value);
  return next;
}

export function publicProfileTab(value: string | null): string {
  return !value || value === "overview" || value === "saved" || value === "downloads" ? "resources" : value;
}