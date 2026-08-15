import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, FileText, Upload } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const TeacherResources = () => {
  const navigate = useNavigate();
  const { workspace, fullName } = useTeacherContext();
  const { resources } = useTeacherDashboard();
  const [tab, setTab] = useState<"all" | "personal" | "school">("all");
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (resources.data || []).filter((r) => {
      if (tab !== "all" && r.ownership !== tab) return false;
      if (!q) return true;
      return `${r.title} ${r.subject ?? ""} ${r.class_name ?? ""}`.toLowerCase().includes(q);
    });
  }, [resources.data, tab, search]);

  return (
    <div>
      <PageHeading
        title="Resources"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={
          <Button size="sm" className="rounded-xl" onClick={() => navigate("/library?upload=1")}>
            <Upload className="mr-1.5 h-4 w-4" /> Upload Resource
          </Button>
        }
      />
      <SectionCard>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
            <TabsList className="h-9 rounded-xl">
              <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
              <TabsTrigger value="personal" className="text-xs">My Profile</TabsTrigger>
              <TabsTrigger value="school" className="text-xs">School</TabsTrigger>
            </TabsList>
          </Tabs>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resources…"
            className="h-9 max-w-xs rounded-xl"
          />
        </div>

        {resources.isLoading ? (
          <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={BookOpen} title="No resources found" />
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={`${r.source}-${r.id}`} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <FileText className="h-4 w-4 text-primary" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[r.class_name, r.subject, r.resource_type].filter(Boolean).join(" • ")} · {fmt(r.created_at)}
                  </span>
                  {r.ownership === "school" && (
                    <span className="block truncate text-[11px] text-muted-foreground">By: {fullName}</span>
                  )}
                </span>
                <Badge variant={r.ownership === "school" ? "default" : "outline"} className="h-fit text-[10px]">
                  {r.ownership === "school" ? workspace?.school?.name ?? "School" : "My Profile"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherResources;
