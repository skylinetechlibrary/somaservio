export interface ThreadComment {
  id: string;
  parent_id: string | null;
  is_hidden?: boolean | null;
}

export function commentThreads<T extends ThreadComment>(rows: T[]) {
  const visible = rows.filter(row => !row.is_hidden);
  const byId = new Map(visible.map(row => [row.id, row]));
  const threads = visible.filter(row => !row.parent_id).map(comment => ({ comment, replies: [] as T[] }));
  const roots = new Map(threads.map(thread => [thread.comment.id, thread]));
  for (const row of visible) {
    if (!row.parent_id) continue;
    let parent = byId.get(row.parent_id);
    const visited = new Set([row.id]);
    while (parent?.parent_id && !visited.has(parent.id)) {
      visited.add(parent.id);
      parent = byId.get(parent.parent_id);
    }
    if (parent && !visited.has(parent.id)) roots.get(parent.id)?.replies.push(row);
  }
  return threads;
}

export function removeCommentThread<T extends ThreadComment>(rows: T[], id: string): T[] {
  const removed = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of rows) {
      if (row.parent_id && removed.has(row.parent_id) && !removed.has(row.id)) {
        removed.add(row.id);
        changed = true;
      }
    }
  }
  return rows.filter(row => !removed.has(row.id));
}