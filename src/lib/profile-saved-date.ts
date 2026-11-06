import { differenceInCalendarDays, format, isValid } from "date-fns";

export function formatSavedDate(iso?: string | null, now = new Date()): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (!isValid(date)) return "";
  const days = differenceInCalendarDays(now, date);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return format(date, "EEEE");
  return format(date, date.getFullYear() === now.getFullYear() ? "do MMMM" : "do MMMM yyyy");
}