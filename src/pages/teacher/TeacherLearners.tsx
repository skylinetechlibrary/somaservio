import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Info, Users } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import { classOptions, normalizeClassLabel } from "@/lib/class-labels";

const TeacherLearners = () => {
  const [params] = useSearchParams();
  const { workspace, activeSchoolId } = useTeacherContext();
  const { learners } = useTeacherDashboard();
  const [search, setSearch] = useState("");
  const [cls, setCls] = useState(() => {
    const c = params.get("class");
    return c ? normalizeClassLabel(c) : "all";
  });

  const hasAssignedClasses = (workspace?.class_names.length ?? 0) > 0;
  const options = useMemo(
    () => classOptions([...(workspace?.class_names ?? []), ...(learners.data || []).map((l) => l.class_name)]),
    [learners.data, workspace?.class_names],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (learners.data || []).filter((l) => {
      if (cls !== "all" && normalizeClassLabel(l.class_name) !== cls) return false;
      if (!q) return true;
      return `${l.full_name} ${l.learner_uid ?? ""}`.toLowerCase().includes(q);
    });
  }, [learners.data, search, cls]);

  return (
    <div>
      <PageHeading
        title="Learners"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={!learners.isLoading && activeSchoolId ? <Badge variant="secondary">{rows.length} learner{rows.length === 1 ? "" : "s"}</Badge> : undefined}
      />
      {activeSchoolId && !hasAssignedClasses && !learners.isLoading && (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-border/60 bg-card p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          Your school hasn't assigned you classes yet, so all active learners at {workspace?.school?.name ?? "the school"} are shown.
        </p>
      )}
      <SectionCard>
        <div className="mb-3 flex flex-wrap gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or learner ID…"
            className="h-9 min-w-0 flex-1 rounded-xl sm:max-w-xs"
          />
          <Select value={cls} onValueChange={setCls}>
            <SelectTrigger className="h-9 w-40 rounded-xl"><SelectValue /></SelectTrigger>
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
          <EmptyState icon={Users} title="No learners found" hint="Learners enrolled in your classes appear here." />
        ) : (
          <>
            <ul className="space-y-2 sm:hidden">
              {rows.map((l) => (
                <li key={l.id} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {l.full_name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{l.full_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[l.class_name, l.stream, l.learner_uid].filter(Boolean).join(" • ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-sm sm:table">
              <thead>
                <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Learner</th>
                  <th className="py-2 pr-3 font-medium">Learner ID</th>
                  <th className="py-2 pr-3 font-medium">Class</th>
                  <th className="py-2 pr-3 font-medium">Stream</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-b border-border/40 last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{l.full_name}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{l.learner_uid || "—"}</td>
                    <td className="py-2.5 pr-3">{l.class_name || "—"}</td>
                    <td className="py-2.5 pr-3">{l.stream || "—"}</td>
                    <td className="py-2.5">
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
