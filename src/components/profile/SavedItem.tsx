import type { ReactNode } from "react";
import { formatSavedDate } from "@/lib/profile-saved-date";

export default function SavedItem({ date, children }: { date?: string | null; children: ReactNode }) {
  const label = formatSavedDate(date);
  return <div className="min-w-0 space-y-1.5">
    {label && <time dateTime={date || undefined} title={date ? new Date(date).toLocaleString() : undefined} className="block text-xs font-medium text-muted-foreground">{label}</time>}
    {children}
  </div>;
}