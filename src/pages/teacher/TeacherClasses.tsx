import { Link } from "react-router-dom";
import { GraduationCap, ChevronRight } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Badge } from "@/components/ui/badge";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import { sameClass } from "@/lib/class-labels";

const TeacherClasses = () => {
  const { myClasses, workspace, subjects } = useTeacherContext();
  const { learners } = useTeacherDashboard();

  const countFor = (name: string) =>
    (learners.data || []).filter((l) => sameClass(l.class_name, name)).length;

  return (
    <div>
      <PageHeading title="Classes" subtitle={workspace?.school?.name || "Personal workspace"} />
      <SectionCard>
        {myClasses.length === 0 ? (
          <EmptyState icon={GraduationCap} title="No classes assigned" hint="Your school administrator assigns classes to your account." />
        ) : (
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {myClasses.map((c) => (
              <Link
                key={c.id}
                to={`/teacher-dashboard/learners?class=${encodeURIComponent(c.name)}`}
                className="flex items-center gap-3 rounded-xl border border-border/60 p-3 transition-colors hover:bg-muted/60"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                  {c.name.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{c.name}</span>
                  <span className="block break-words text-xs text-muted-foreground">
                    {[c.level, (c.streams || []).join(" / ") || c.stream, subjects.slice(0, 2).join(", ")]
                      .filter(Boolean)
                      .join(" • ") || "—"}
                  </span>
                  <span className="mt-1 block text-xs font-medium">{countFor(c.name)} learners</span>
                </span>
                <Badge variant="secondary" className="h-fit text-[10px]">Active</Badge>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherClasses;
