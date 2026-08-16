import { Trophy } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreatorDashboard } from "@/hooks/useCreatorDashboard";

const CreatorAchievements = () => {
  const { overview } = useCreatorDashboard();
  const d = overview.data;

  const milestones = [
    { label: "First video published", done: (d?.videos.length ?? 0) > 0 },
    { label: "First resource published", done: (d?.resources.length ?? 0) > 0 },
    { label: "First live lesson hosted", done: (d?.lives.length ?? 0) > 0 },
    { label: "100 followers", done: (d?.stats.followers ?? 0) >= 100 },
    { label: "1,000 content views", done: (d?.stats.contentViews ?? 0) >= 1000 },
    { label: "500 resource downloads", done: (d?.stats.downloads ?? 0) >= 500 },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight">Achievements</h1>
      {overview.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {milestones.map((m) => (
            <div key={m.label} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background p-4">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${m.done ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                <Trophy className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-medium">{m.label}</p>
                <p className="text-xs text-muted-foreground">{m.done ? "Unlocked" : "Locked"}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CreatorAchievements;
