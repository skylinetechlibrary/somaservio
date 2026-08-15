import { useEffect, useState } from "react";
import { Medal, Award, Target, Flame } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { PageHeading, SectionCard, StatCard, EmptyState, formatDate } from "@/components/learner/shared";

interface Attempt {
  id: string;
  quiz_id: string;
  score: number | null;
  total_marks: number | null;
  percentage: number | null;
  completed_at: string | null;
  quiz_title?: string;
}

const LearnerAchievements = () => {
  const { enrollment, userId } = useLearnerContext();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [downloads, setDownloads] = useState(0);

  useEffect(() => {
    if (!enrollment) return;
    let alive = true;
    (async () => {
      const [attemptRes, dlRes] = await Promise.all<any>([
        (supabase as any).from("school_quiz_attempts")
          .select("id, quiz_id, score, total_marks, percentage, completed_at")
          .eq("learner_id", enrollment.id).order("completed_at", { ascending: false }).limit(50),
        userId
          ? (supabase as any).from("downloads").select("id", { count: "exact", head: true }).eq("user_id", userId)
          : Promise.resolve({ count: 0 }),
      ]);
      if (!alive) return;
      const rows: Attempt[] = (attemptRes.data as Attempt[]) || [];
      const quizIds = Array.from(new Set(rows.map((r) => r.quiz_id)));
      if (quizIds.length) {
        const { data: quizzes } = await (supabase as any).from("school_quizzes").select("id, title").in("id", quizIds);
        const map = new Map(((quizzes as any[]) || []).map((q) => [q.id, q.title]));
        rows.forEach((r) => { r.quiz_title = map.get(r.quiz_id) || "Quiz"; });
      }
      setAttempts(rows);
      setDownloads(dlRes?.count || 0);
    })();
    return () => { alive = false; };
  }, [enrollment, userId]);

  const completed = attempts.length;
  const best = attempts.reduce((m, a) => Math.max(m, a.percentage || 0), 0);
  const average = completed ? Math.round(attempts.reduce((s, a) => s + (a.percentage || 0), 0) / completed) : 0;

  const badges = [
    { icon: Target, label: "First quiz completed", earned: completed >= 1 },
    { icon: Flame, label: "5 quizzes completed", earned: completed >= 5 },
    { icon: Award, label: "Scored 80% or higher", earned: best >= 80 },
    { icon: Medal, label: "10 resources downloaded", earned: downloads >= 10 },
  ];

  return (
    <div className="space-y-4">
      <PageHeading title="Achievements" subtitle="Your progress, scores and badges" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Target} value={completed} label="Quizzes completed" />
        <StatCard icon={Award} value={`${best}%`} label="Best score" tone="success" />
        <StatCard icon={Flame} value={`${average}%`} label="Average score" tone="warning" />
        <StatCard icon={Medal} value={downloads} label="Downloads" tone="accent" />
      </div>

      <SectionCard title="Badges">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {badges.map((b) => (
            <Card key={b.label} className={`rounded-2xl border-border/60 ${b.earned ? "" : "opacity-50"}`}>
              <CardContent className="flex flex-col items-center gap-2 p-4 text-center">
                <span className={`flex h-11 w-11 items-center justify-center rounded-full ${b.earned ? "bg-amber-500/15 text-amber-600" : "bg-muted text-muted-foreground"}`}>
                  <b.icon className="h-5 w-5" />
                </span>
                <p className="text-xs font-medium leading-tight">{b.label}</p>
                <Badge variant={b.earned ? "secondary" : "outline"} className="text-[10px]">{b.earned ? "Earned" : "Locked"}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Score history">
        {attempts.length === 0 ? (
          <EmptyState icon={Medal} title="No attempts yet" hint="Complete a quiz to start building your record." />
        ) : (
          <ul className="divide-y divide-border/60">
            {attempts.map((a) => (
              <li key={a.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium">{a.quiz_title}</p>
                  <span className="shrink-0 text-sm font-semibold">{a.percentage ?? 0}%</span>
                </div>
                <Progress value={a.percentage ?? 0} className="mt-1.5 h-2" />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {a.score ?? 0}/{a.total_marks ?? 0} • {formatDate(a.completed_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default LearnerAchievements;
