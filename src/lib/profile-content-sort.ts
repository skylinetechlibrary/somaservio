export type ProfileContentSort = "popular" | "latest" | "oldest";

/** Sort only the already-authorized rows; never mutate fetched data. */
export function sortProfileContent<T>(
  rows: readonly T[],
  order: ProfileContentSort,
  dateOf: (row: T) => string | null | undefined,
  popularityOf: (row: T) => number | null | undefined,
): T[] {
  const timestamp = (row: T) => {
    const value = Date.parse(dateOf(row) || "");
    return Number.isFinite(value) ? value : 0;
  };
  return [...rows].sort((a, b) => {
    if (order === "popular") {
      const difference = (popularityOf(b) || 0) - (popularityOf(a) || 0);
      if (difference) return difference;
    }
    return order === "oldest" ? timestamp(a) - timestamp(b) : timestamp(b) - timestamp(a);
  });
}