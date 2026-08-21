import { Link } from "react-router-dom";
import { Radio, Clock, CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionCard, EmptyState } from "@/components/learner/shared";
import { useLogImpressions, useRecommendedLive } from "@/hooks/useRecommendations";
import { cn } from "@/lib/utils";

interface Props {
  schoolId?: string | null;
  limit?: number;
  title?: string;
  hideWhenEmpty?: boolean;
  className?: string;
}

const startsIn = (iso: string) => {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "now";
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `in ${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `in ${hrs}h`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

const LiveRecommendations = ({
  schoolId = null,
  limit = 6,
  title = "Recommended Live Lessons",
  hideWhenEmpty = false,
  className,
}: Props) => {
  const { data, isLoading } = useRecommendedLive({ schoolId, limit });

  useLogImpressions(
    "live",
    data?.map((s) => ({ id: s.session_id, score: s.score })),
    "live",
  );

  if (!isLoading && !data?.length && hideWhenEmpty) return null;

  return (
    <SectionCard title={title} className={className}>
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
        </div>
      ) : !data?.length ? (
        <EmptyState icon={Radio} title="No live lessons right now" hint="Recommended sessions will appear here." />
      ) : (
        <div className="space-y-2">
          {data.map((s) => {
            const isLive = s.status_label === "LIVE NOW";
            return (
              <div
                key={s.session_id}
                className="flex items-center gap-3 rounded-xl border border-border/60 p-2.5"
              >
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                    isLive ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary",
                  )}
                >
                  {isLive ? <Radio className="h-4 w-4" /> : s.status_label === "STARTING SOON" ? <Clock className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={isLive ? "destructive" : "secondary"}
                      className="rounded-full px-2 py-0 text-[10px] font-semibold"
                    >
                      {s.status_label}
                    </Badge>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {isLive ? "on air" : startsIn(s.starts_at)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-semibold">{s.title || "Live lesson"}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {[s.teacher_name, s.subject, s.class_level].filter(Boolean).join(" • ")} — {s.reason}
                  </p>
                </div>
                {isLive && (
                  <Button asChild size="sm" className="h-7 shrink-0 rounded-full px-3 text-[11px]">
                    <Link to={`/join-live?room=${encodeURIComponent(s.room_name || "")}&id=${s.session_id}`}>Join</Link>
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
};

export default LiveRecommendations;
