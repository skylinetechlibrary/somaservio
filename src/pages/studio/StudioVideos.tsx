import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { Plus, Video as VideoIcon, Clock, CheckCircle2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Human-readable "time ago" that updates over time. */
function timeAgo(iso: string | null | undefined, now: number): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  const diff = Math.max(0, now - then);
  const s = Math.floor(diff / 1000);
  if (s < 45) return "Just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w} week${w === 1 ? "" : "s"} ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} month${mo === 1 ? "" : "s"} ago`;
  const y = Math.floor(d / 365);
  return `${y} year${y === 1 ? "" : "s"} ago`;
}

function formatSchedule(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString(undefined, { day: "2-digit", month: "long", year: "numeric" });
  const time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  // Best-effort timezone abbreviation (falls back to offset)
  const tz = d.toLocaleTimeString(undefined, { timeZoneName: "short" }).split(" ").pop() || "";
  return { date, time, tz };
}

function DescriptionBlock({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > 140;
  return (
    <div className="mt-2">
      <p className={cn("text-xs text-muted-foreground whitespace-pre-wrap transition-all", !expanded && isLong && "line-clamp-2")}>
        {text}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-[11px] font-medium text-primary hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

export default function StudioVideos() {
  const { channel } = useStudioChannel();
  const [now, setNow] = useState(() => Date.now());

  // Real-time "ago" ticker
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const { data: videos = [] } = useQuery({
    queryKey: ["studio-videos-list", channel?.id],
    enabled: !!channel?.refId,
    refetchOnMount: true,
    refetchInterval: 60_000,
    queryFn: async () => {
      let q: any = supabase
        .from("videos")
        .select("id,title,description,thumbnail_url,status,visibility,scheduled_at,published_at,views_count,likes_count,created_at,processing_status,school_id,user_id,deleted");
      if (channel?.type === "school") q = q.eq("school_id", channel.refId!);
      else if (channel?.type === "teacher") q = q.eq("school_id", channel.schoolId!).eq("user_id", channel.refId!);
      else q = q.eq("user_id", channel!.refId!);
      const { data, error } = await q.eq("deleted", false).order("created_at", { ascending: false });
      if (error) { console.error("[StudioVideos] query failed:", error); throw error; }
      return data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Videos</h1>
          <p className="text-sm text-muted-foreground">Upload and manage your video content.</p>
        </div>
        <Button asChild><Link to="/studio/videos/upload"><Plus className="h-4 w-4 mr-1" />Upload video</Link></Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
        {videos.length === 0 && (
          <Card className="p-10 col-span-full text-center">
            <VideoIcon className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
            <div className="font-medium mb-1">No videos yet</div>
            <div className="text-sm text-muted-foreground mb-4">Upload your first video to start growing your channel.</div>
            <Button asChild><Link to="/studio/videos/upload"><Plus className="h-4 w-4 mr-1" />Upload video</Link></Button>
          </Card>
        )}
        {videos.map((v: any) => {
          const isScheduled =
            v.status === "scheduled" &&
            v.scheduled_at &&
            new Date(v.scheduled_at).getTime() > now;
          const publishedAt = v.published_at || (!isScheduled ? v.created_at : null);
          return (
            <Card key={v.id} className="overflow-hidden hover:shadow-md transition-shadow flex flex-col">
              <div className="aspect-video bg-muted relative">
                {v.thumbnail_url && (
                  <img src={v.thumbnail_url} alt={v.title} className="w-full h-full object-cover" loading="lazy" />
                )}
                {v.processing_status && v.processing_status !== "ready" && (
                  <Badge className="absolute top-2 left-2 bg-black/70 text-white">{v.processing_status}</Badge>
                )}
                {isScheduled && (
                  <Badge className="absolute top-2 right-2 bg-amber-500/90 text-white gap-1">
                    <Clock className="h-3 w-3" /> Scheduled
                  </Badge>
                )}
              </div>
              <div className="p-3 flex-1 flex flex-col">
                <div className="font-medium text-sm line-clamp-2">{v.title}</div>

                {v.description ? <DescriptionBlock text={v.description} /> : null}

                <div className="mt-3 pt-3 border-t text-xs text-muted-foreground space-y-1">
                  {isScheduled ? (
                    (() => {
                      const s = formatSchedule(v.scheduled_at);
                      return (
                        <div className="flex items-start gap-1.5 text-amber-600">
                          <Clock className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                          <div>
                            <div className="font-medium">Scheduled for</div>
                            <div>{s.date}</div>
                            <div>{s.time} {s.tz && `(${s.tz})`}</div>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="flex items-center gap-1.5 text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span className="font-medium">Published</span>
                      <span>· {timeAgo(publishedAt, now)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span>{v.views_count ?? 0} views</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {isScheduled ? "scheduled" : (v.visibility ?? "public")}
                    </Badge>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
