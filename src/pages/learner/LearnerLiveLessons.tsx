import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Radio, CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { PageHeading, SectionCard, EmptyState, formatDateTime } from "@/components/learner/shared";

const LearnerLiveLessons = () => {
  const { activeSchoolId } = useLearnerContext();
  const navigate = useNavigate();
  const [live, setLive] = useState<any[]>([]);
  const [scheduled, setScheduled] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeSchoolId) return;
    let active = true;
    (async () => {
      setLoading(true);
      const [liveRes, schedRes] = await Promise.all<any>([
        (supabase as any).from("live_sessions").select("*").eq("school_id", activeSchoolId).eq("is_active", true)
          .order("started_at", { ascending: false }),
        (supabase as any).from("scheduled_sessions").select("*").eq("school_id", activeSchoolId)
          .order("scheduled_at", { ascending: true }).limit(20),
      ]);
      if (!active) return;
      setLive((liveRes.data as any[]) || []);
      setScheduled((schedRes.data as any[]) || []);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [activeSchoolId]);

  return (
    <div className="space-y-4">
      <PageHeading title="Live Lessons" subtitle="Join classes streaming from your school right now" />

      <SectionCard title="Live now">
        {loading ? (
          <div className="h-20 animate-pulse rounded-xl bg-muted" />
        ) : live.length === 0 ? (
          <EmptyState icon={Radio} title="No live lessons right now" hint="You'll be notified when your teacher goes live." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {live.map((s) => (
              <Card key={s.id} className="rounded-2xl border-border/60">
                <CardContent className="flex items-center gap-3 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
                    <Radio className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{s.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{[s.subject, s.class_level].filter(Boolean).join(" • ")}</p>
                  </div>
                  <Button size="sm" className="rounded-full" onClick={() => navigate(`/join-live/${s.id}`)}>Join</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Upcoming">
        {scheduled.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No scheduled lessons" />
        ) : (
          <ul className="divide-y divide-border/60">
            {scheduled.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CalendarClock className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{[s.subject, s.class_level].filter(Boolean).join(" • ")}</p>
                </div>
                <Badge variant="secondary" className="text-[10px]">{formatDateTime(s.scheduled_at)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default LearnerLiveLessons;
