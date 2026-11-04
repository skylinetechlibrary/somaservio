export const populatedProfileTabs = (counts: Record<string, number>) =>
  ["jobs", "goods", "courses", "services"].filter((key) => (counts[key] || 0) > 0);