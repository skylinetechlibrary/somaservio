/** Preserve the collection's order; every resulting row gets a wooden plank. */
export function groupShelfBooks<T>(books: readonly T[], capacity: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < books.length; i += capacity) rows.push(books.slice(i, i + capacity));
  return rows;
}

export const shelfNeedsScroll = (rowCount: number) => rowCount > 3;