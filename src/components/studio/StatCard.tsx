import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

export function StatCard({ label, value, icon: Icon, hint, accent, comingSoon }: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
  accent?: "primary" | "emerald" | "amber" | "rose" | "violet";
  comingSoon?: boolean;
}) {
  const accents = {
    primary: "from-primary/15 to-primary/5 text-primary",
    emerald: "from-emerald-500/15 to-emerald-500/5 text-emerald-600",
    amber: "from-amber-500/15 to-amber-500/5 text-amber-600",
    rose: "from-rose-500/15 to-rose-500/5 text-rose-600",
    violet: "from-violet-500/15 to-violet-500/5 text-violet-600",
  };
  const tone = accents[accent ?? "primary"];
  return (
    <Card className="p-4 relative overflow-hidden border bg-card hover:shadow-md transition-shadow">
      <div className={cn("absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl bg-gradient-to-br", tone)} />
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{label}</div>
          <div className="mt-1 text-2xl font-bold tabular-nums truncate">
            {comingSoon ? <span className="text-base text-muted-foreground font-normal">Coming soon</span> : value}
          </div>
          {hint && <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>}
        </div>
        <div className={cn("p-2 rounded-lg bg-gradient-to-br", tone)}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </Card>
  );
}
