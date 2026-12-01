import { useNavigationState } from '@/hooks/useNavigationState';
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Info, Users } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import OptimizedImage from "@/components/OptimizedImage";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard, type TeacherLearner } from "@/hooks/useTeacherDashboard";
import { classOptions, normalizeClassLabel } from "@/lib/class-labels";
import { cn } from "@/lib/utils";
import { modeOf } from "@/lib/learner-enrollment";

const initials = (name: string) =>
  name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

/** Student profile picture with an initials fallback when none is set. */
const LearnerAvatar = ({ learner, className }: { learner: TeacherLearner; className?: string }) => {
  const fallback = (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary", className)}>
      {initials(learner.full_name)}
    </span>
  );
  if (!learner.avatar_url) return fallback;
  return (
    <OptimizedImage
      src={learner.avatar_url}
      alt={learner.full_name}
      fallback={fallback}
      className={cn("shrink-0 rounded-full object-cover", className)}
      skeletonClassName="rounded-full"
    />
  );
};

const TeacherLearners = () => {
  const [params] = useSearchParams();
  const { workspace, activeSchoolId, myClasses, userId } = useTeacherContext();
  const { learners } = useTeacherDashboard();
  const [search, setSearch] = useNavigationState("pages/teacher/TeacherLearners.tsx.search", "");
  const [group, setGroup] = useNavigationState<"physical" | "online">("pages/teacher/TeacherLearners.tsx.group", params.get("group") === "online" ? "online" : "physical");
  const [cls, setCls] = useNavigationState("pages/teacher/TeacherLearners.tsx.cls", () => {
    const c = params.get("class");
    return c ? normalizeClassLabel(c) : "all";
  });

  const hasAssignedClasses = (workspace?.class_names.length ?? 0) > 0 || myClasses.some((c) => c.class_teacher_id === userId);
  const options = useMemo(
    () => classOptions([...(workspace?.class_names ?? []), ...(learners.data || []).map((l) => l.class_name)]),
    [learners.data, workspace?.class_names],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (learners.data || []).filter((l) => {
      if (modeOf(l) !== group) return false;
      if (cls !== "all" && normalizeClassLabel(l.class_name) !== cls) return false;
      if (!q) return true;
      return `${l.full_name} ${l.class_name ?? ""} ${l.stream ?? ""} ${(l.subject_names ?? []).join(" ")}`.toLowerCase().includes(q);
    });
  }, [learners.data, search, cls, group]);
  const counts = useMemo(() => {
    const all = learners.data || [];
    return { physical: all.filter((l) => modeOf(l) === "physical").length, online: all.filter((l) => modeOf(l) === "online").length };
  }, [learners.data]);

  return (
    <div className="min-w-0">
      <PageHeading
        title="Learners"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={!learners.isLoading && activeSchoolId ? <Badge variant="secondary">{rows.length} learner{rows.length === 1 ? "" : "s"}</Badge> : undefined}
      />
      {activeSchoolId && !hasAssignedClasses && !learners.isLoading && (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-border/60 bg-card p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          {workspace?.school?.name ?? "Your school"} hasn't assigned you a class or subject classes yet. Learners appear here once you are made a class teacher or given classes to teach.
        </p>
      )}
      <SectionCard>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label="Learner groups">
          {([
            ["physical", "My School Learners"],
            ["online", "My Online Learners"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={group === key}
              onClick={() => setGroup(key)}
              className={cn(
                "min-w-0 truncate rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                group === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label} ({counts[key]})
            </button>
          ))}
        </div>
        {group === "online" && (
          <p className="mb-3 text-xs text-muted-foreground">
            Online learners study with your school remotely. They only see resources, assignments and exams set for their class.
          </p>
        )}
        <div className="mb-3 flex flex-wrap gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or class…"
            className="h-9 min-w-[10rem] flex-1 rounded-xl sm:max-w-xs"
          />
          <Select value={cls} onValueChange={setCls}>
            <SelectTrigger className="h-9 w-full rounded-xl min-[400px]:w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All my classes</SelectItem>
              {options.map((c) => (
                <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!activeSchoolId ? (
          <EmptyState icon={Users} title="Choose a school" hint="Switch to a school workspace to see its learners." />
        ) : learners.isLoading ? (
          <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}</div>
        ) : learners.isError ? (
          <EmptyState icon={Users} title="Couldn't load learners" hint="Please refresh the page to try again." />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title={group === "online" ? "No online learners" : "No learners found"}
            hint={group === "online" ? "Online learners in your classes appear here once the school approves them." : "Learners enrolled in your classes appear here."}
          />
        ) : (
          <>
            <ul className="space-y-2 md:hidden">
              {rows.map((l) => (
                <li key={l.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-border/60 p-3">
                  <LearnerAvatar learner={l} className="h-10 w-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{l.full_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[l.class_name, l.stream].filter(Boolean).join(" • ") || "—"}
                    </span>
                    {(l.subject_names?.length ?? 0) > 0 && (
                      <span className="block truncate text-[11px] text-muted-foreground/80">{l.subject_names!.join(", ")}</span>
                    )}
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {l.is_class_teacher && <Badge variant="outline" className="text-[10px]">My class</Badge>}
                    <Badge variant="secondary" className="text-[10px] capitalize">{l.status || "active"}</Badge>
                  </span>
                </li>
              ))}
            </ul>
            <table className="hidden w-full table-fixed text-sm md:table">
              <thead>
                <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
                  <th className="w-[32%] py-2 pr-3 font-medium">Learner</th>
                  <th className="py-2 pr-3 font-medium">Class</th>
                  <th className="w-20 py-2 pr-3 font-medium">Stream</th>
                  <th className="w-[28%] py-2 pr-3 font-medium">Subjects</th>
                  <th className="w-24 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-b border-border/40 last:border-0">
                    <td className="py-2 pr-3">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <LearnerAvatar learner={l} className="h-8 w-8" />
                        <span className="truncate font-medium">{l.full_name}</span>
                      </span>
                    </td>
                    <td className="truncate py-2 pr-3">
                      {l.class_name || "—"}
                      {l.is_class_teacher && <Badge variant="outline" className="ml-1.5 text-[10px]">My class</Badge>}
                    </td>
                    <td className="truncate py-2 pr-3">{l.stream || "—"}</td>
                    <td className="truncate py-2 pr-3" title={(l.subject_names ?? []).join(", ")}>
                      {(l.subject_names ?? []).join(", ") || "—"}
                    </td>
                    <td className="py-2">
                      <Badge variant="secondary" className="text-[10px] capitalize">{l.status || "active"}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherLearners;
