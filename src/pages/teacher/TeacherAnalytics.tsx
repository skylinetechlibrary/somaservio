import { BarChart3 } from "lucide-react";
import { PageHeading, SectionCard, EmptyState, StatCard } from "@/components/learner/shared";
import { Users, BookOpen, Clapperboard, Eye } from "lucide-react";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";

const TeacherAnalytics = () => {
  const { workspace } = useTeacherContext();
  const { learners, resources, videos, performance } = useTeacherDashboard();
  const totalViews = (videos.data || []).reduce((s, v) => s + (v.views_count ?? 0), 0);

  return (
    <div className="space-y-4">
      <PageHeading title="Analytics" subtitle={workspace?.school?.name || "Personal workspace"} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={Users} value={learners.data?.length ?? 0} label="Learners reached" />
        <StatCard icon={BookOpen} value={resources.data?.length ?? 0} label="Resources" tone="success" />
        <StatCard icon={Clapperboard} value={videos.data?.length ?? 0} label="Videos" tone="warning" />
        <StatCard icon={Eye} value={totalViews} label="Video views" tone="accent" />
      </div>

      <SectionCard title="Learner performance">
        {!performance.data?.average ? (
          <EmptyState icon={BarChart3} title="Not enough data yet" hint="Analytics appear once learners attempt your quizzes." />
        ) : (
          <div className="space-y-3">
            <p className="text-3xl font-bold">{performance.data.average}%</p>
            <p className="text-xs text-muted-foreground">Average score across {performance.data.attempts} attempts</p>
            <div className="space-y-2">
              {performance.data.buckets.map((b: any) => {
                const pct = Math.round((b.count / performance.data!.attempts) * 100);
                return (
                  <div key={b.label}>
                    <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                      <span>{b.label}</span>
                      <span>{b.count} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div className={`h-full ${b.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherAnalytics;
