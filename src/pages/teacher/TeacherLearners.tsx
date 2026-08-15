import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Users } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";

const TeacherLearners = () => {
  const [params] = useSearchParams();
  const { myClasses, workspace } = useTeacherContext();
  const { learners } = useTeacherDashboard();
  const [search, setSearch] = useState("");
  const [cls, setCls] = useState(params.get("class") || "all");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (learners.data || []).filter((l) => {
      if (cls !== "all" && (l.class_name || "").toLowerCase() !== cls.toLowerCase()) return false;
      if (!q) return true;
      return `${l.full_name} ${l.learner_uid ?? ""}`.toLowerCase().includes(q);
    });
  }, [learners.data, search, cls]);

  return (
    <div>
      <PageHeading title="Learners" subtitle={workspace?.school?.name || "Personal workspace"} />
      <SectionCard>
        <div className="mb-3 flex flex-wrap gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search learners…"
            className="h-9 max-w-xs rounded-xl"
          />
          <Select value={cls} onValueChange={setCls}>
            <SelectTrigger className="h-9 w-44 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {myClasses.map((c) => (
                <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {learners.isLoading ? (
          <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="No learners found" hint="Learners enrolled in your classes appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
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
          </div>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherLearners;
