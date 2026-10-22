/** Resolve through the same authorized query as the player. Run as part of the
 * feed refresh, not an effect depending on mutable/optimistic feed state. */
export async function includeDeepLinkedVideo<T extends { id: string }>(
  feed: T[], selectedId: string | null, load: (id: string) => Promise<T | null>,
): Promise<T[]> {
  if (!selectedId || feed.some((video) => video.id === selectedId)) return feed;
  const selected = await load(selectedId);
  return selected?.id === selectedId ? [selected, ...feed] : feed;
}