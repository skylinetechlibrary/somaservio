/** Date-picker deadlines include the entire UTC calendar day. Legacy midnight
 * timestamps are date-only deadlines; explicit non-midnight cutoffs stay intact. */
export function jobDeadlineCutoff(deadline?: string | null): number | null {
  if (!deadline) return null;
  const timestamp = Date.parse(deadline);
  if (!Number.isFinite(timestamp)) return null;
  const day = new Date(timestamp);
  if (/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
      (day.getUTCHours() === 0 && day.getUTCMinutes() === 0 &&
       day.getUTCSeconds() === 0 && day.getUTCMilliseconds() === 0)) {
    day.setUTCHours(23, 59, 59, 999);
    return day.getTime();
  }
  return timestamp;
}

export function isJobClosed(deadline?: string | null, now = Date.now()): boolean {
  const cutoff = jobDeadlineCutoff(deadline);
  return cutoff !== null && now > cutoff;
}

export function jobApplicationState(posterId: string | null, userId: string | null, hasApplied: boolean) {
  if (userId && posterId === userId) return "owner";
  if (userId && hasApplied) return "applied";
  return "eligible";
}

export function jobDeadlineForStorage(date: string): string | null {
  const cutoff = jobDeadlineCutoff(date);
  return cutoff === null ? null : new Date(cutoff).toISOString();
}

export function buildJobReport(job: { id: string; user_id: string | null }, userId: string, reason: string) {
  return {
    content_type: "job",
    content_id: job.id,
    creator_id: job.user_id,
    user_id: userId,
    feedback: "reported",
    reason: reason.trim().slice(0, 1000),
  };
}