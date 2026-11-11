import { CalendarDays, Clock, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatEventDay, type PortalCalendarEvent } from "@/lib/portal-calendar";

/** One tappable calendar entry showing when (and where) it happens. */
export const CalendarEventRow = ({ event, onOpen }: { event: PortalCalendarEvent; onOpen: () => void }) => (
  <li className="min-w-0">
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full min-w-0 gap-3 rounded-xl border border-border/60 p-3 text-left transition-colors hover:bg-muted/50"
    >
      <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10 text-center text-primary">
        <span className="text-[10px] font-medium uppercase">{event.at.toLocaleDateString("en-GB", { month: "short" })}</span>
        <span className="text-base font-bold leading-none">{event.at.getDate()}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="min-w-0 break-words text-sm font-medium">{event.title}</span>
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3 shrink-0" />{formatEventDay(event.at)}</span>
          <span className="flex items-center gap-1"><Clock className="h-3 w-3 shrink-0" />{event.timeLabel || "All day"}</span>
          {event.location && <span className="flex min-w-0 items-center gap-1"><MapPin className="h-3 w-3 shrink-0" /><span className="break-words">{event.location}</span></span>}
        </span>
        {event.meta && <span className="mt-0.5 block break-words text-[11px] text-muted-foreground">{event.meta}</span>}
        <span className="mt-1.5 flex flex-wrap gap-1">
          <Badge variant="secondary" className="text-[10px]">{event.typeLabel}</Badge>
          {event.status && <Badge variant={event.status === "Live" ? "destructive" : "outline"} className="text-[10px]">{event.status}</Badge>}
        </span>
      </span>
    </button>
  </li>
);

export default CalendarEventRow;
