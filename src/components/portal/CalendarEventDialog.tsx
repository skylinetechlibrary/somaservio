import { CalendarDays, Clock, MapPin, School, BookOpen } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import OptimizedImage from "@/components/OptimizedImage";
import { formatEventDayLong, type PortalCalendarEvent } from "@/lib/portal-calendar";

const Row = ({ icon: Icon, label, children }: { icon: any; label: string; children: React.ReactNode }) => (
  <div className="flex min-w-0 items-start gap-2.5">
    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="break-words text-sm">{children}</p>
    </div>
  </div>
);

/** Full details of one calendar entry: when, where, who for, and the full message. */
export const CalendarEventDialog = ({ event, onClose }: { event: PortalCalendarEvent | null; onClose: () => void }) => (
  <Dialog open={!!event} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto p-4 sm:p-6">
      {event && (
        <>
          {event.imageUrl && (
            <div className="-mx-4 -mt-4 mb-1 aspect-video overflow-hidden bg-muted sm:-mx-6 sm:-mt-6">
              <OptimizedImage src={event.imageUrl} alt={event.title} className="h-full w-full object-cover" />
            </div>
          )}
          <DialogHeader className="space-y-2 text-left">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary" className="text-[10px]">{event.typeLabel}</Badge>
              {event.status && (
                <Badge variant={event.status === "Live" ? "destructive" : "outline"} className="text-[10px]">{event.status}</Badge>
              )}
            </div>
            <DialogTitle className="break-words pr-6 text-lg leading-snug">{event.title}</DialogTitle>
            <DialogDescription className="sr-only">Full details for {event.title}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 rounded-xl border border-border/60 bg-muted/30 p-3 sm:grid-cols-2">
            <Row icon={CalendarDays} label={event.kind === "assessment" ? "Due date" : "Date"}>
              {formatEventDayLong(event.at)}
              {event.endAt && event.kind === "event" && event.endAt.toDateString() !== event.at.toDateString() && (
                <> – {formatEventDayLong(event.endAt)}</>
              )}
            </Row>
            <Row icon={Clock} label="Time">{event.timeLabel || "All day"}</Row>
            {event.location && <Row icon={MapPin} label="Location">{event.location}</Row>}
            {event.kind !== "event" && event.meta && <Row icon={BookOpen} label="Class & subject">{event.meta}</Row>}
            {event.schoolName && <Row icon={School} label="School">{event.schoolName}</Row>}
          </div>

          {event.description ? (
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">Details</p>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{event.description}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No further details were added.</p>
          )}
        </>
      )}
    </DialogContent>
  </Dialog>
);

export default CalendarEventDialog;
