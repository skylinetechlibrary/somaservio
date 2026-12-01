import { useNavigationState } from '@/hooks/useNavigationState';
import { useResourceHistoryState } from '@/hooks/useResourceHistoryState';
import { useMemo, useState } from "react";
import { BookOpen, FileText, Sparkles, Upload } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ResourcePreview from "@/components/library/ResourcePreview";
import ResourceCard from "@/components/library/ResourceCard";
import ResourceViewToggle from "@/components/resources/ResourceViewToggle";
import { useResourceViewMode } from "@/hooks/useResourceViewMode";
import { profileFromName, useUploaderProfiles } from "@/hooks/useUploaderProfiles";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard, type TeacherResourceRow } from "@/hooks/useTeacherDashboard";
import { useTeacherResourceRecommendations, type RecommendedResource } from "@/hooks/useTeacherResourceRecommendations";
import { useCreatorUpload } from "@/components/creator/CreatorUploadProvider";
import { classOptions, normalizeClassLabel } from "@/lib/class-labels";
import { downloadResourceFile } from "@/lib/library-download";
import type { ResourceRecoMode } from "@/lib/teacher-resource-reco";
import { cn } from "@/lib/utils";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const label = (t?: string | null) => (t || "").replace(/_/g, " ");

/** Same recommendation filters as the teacher Videos page. */
const RECO_FILTERS: Array<{ id: ResourceRecoMode; label: string; hint: string }> = [
  { id: "for_you", label: "For you", hint: "Save or download library resources to improve these picks." },
  { id: "subjects", label: "My subjects", hint: "Resources matching the subjects assigned to you appear here." },
  { id: "following", label: "Following", hint: "Follow teachers and creators to see their resources here." },
  { id: "teachers", label: "Teachers", hint: "Resources by other teachers at your school appear here." },
  { id: "discovery", label: "Discover", hint: "Fresh resources you haven't seen yet." },
];

type Previewable = {
  id: string; title: string; subject: string | null; class_level: string; resource_type: string | null;
  file_path: string | null; file_type?: string | null; file_size?: number | null; created_at: string;
  source: "resources" | "school_resources"; source_name?: string | null; download_count?: number | null;
  is_free?: boolean | null; price?: number | null; uploader_id?: string | null;
};

/** Library card fields shared by the teacher's own/school rows and recommendations. */
const cardResource = (r: {
  id: string; title: string; subject: string | null; file_path?: string | null; file_type?: string | null; file_size?: number | null;
  download_count?: number | null; like_count?: number | null; preview_count?: number | null; share_count?: number | null;
  thumbnail_path?: string | null; created_at: string; uploader_id?: string | null; is_free?: boolean | null; price?: number | null;
}) => ({
  id: r.id,
  title: r.title,
  subject: r.subject || "",
  file_type: r.file_type || "",
  file_size: r.file_size || 0,
  file_path: r.file_path || "",
  download_count: r.download_count || 0,
  like_count: r.like_count || 0,
  preview_count: r.preview_count || 0,
  share_count: r.share_count || 0,
  thumbnail_path: r.thumbnail_path || undefined,
  created_at: r.created_at,
  uploader_id: r.uploader_id || undefined,
  is_free: r.is_free,
  price: r.price,
});

const TeacherResources = () => {
  const upload = useCreatorUpload();
  const { userId, workspace, fullName, subjects: taught, myClasses } = useTeacherContext();
  const [view, setView] = useResourceViewMode();
  const { resources } = useTeacherDashboard();
  const [tab, setTab] = useNavigationState<"all" | "mine" | "school" | "recommended">("pages/teacher/TeacherResources.tsx.tab", "all");
  const [recoMode, setRecoMode] = useNavigationState<ResourceRecoMode>("pages/teacher/TeacherResources.tsx.recoMode", "for_you");
  const reco = useTeacherResourceRecommendations(recoMode, tab === "recommended");
  const [search, setSearch] = useNavigationState("pages/teacher/TeacherResources.tsx.search", "");
  const [cls, setCls] = useNavigationState("pages/teacher/TeacherResources.tsx.cls", "all");
  const [subject, setSubject] = useNavigationState("pages/teacher/TeacherResources.tsx.subject", "all");
  const [type, setType] = useNavigationState("pages/teacher/TeacherResources.tsx.type", "all");
  const [preview, setPreview] = useResourceHistoryState<Previewable>("pages/teacher/TeacherResources.tsx", "resources");

  const data = resources.data || [];
  const classOpts = useMemo(() => classOptions([...myClasses.map((c) => c.name), ...data.map((r) => r.class_name)]), [data, myClasses]);
  const subjectOpts = useMemo(
    () => Array.from(new Set([...taught, ...data.map((r) => r.subject || "")].filter(Boolean))).sort(),
    [data, taught],
  );
  const recoData = reco.data || [];
  const typeOpts = useMemo(
    () => Array.from(new Set([...data, ...(tab === "recommended" ? recoData : [])].map((r) => r.resource_type || "").filter(Boolean))).sort(),
    [data, recoData, tab],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((r) => {
      if (tab === "mine" && !r.mine) return false;
      if (tab === "school" && r.ownership !== "school") return false;
      if (cls !== "all" && normalizeClassLabel(r.class_name) !== cls) return false;
      if (subject !== "all" && (r.subject || "").toLowerCase() !== subject.toLowerCase()) return false;
      if (type !== "all" && r.resource_type !== type) return false;
      if (!q) return true;
      return `${r.title} ${r.subject ?? ""} ${r.class_name ?? ""}`.toLowerCase().includes(q);
    });
  }, [data, tab, search, cls, subject, type]);

  // Recommended results respect the same search, class, subject and type filters.
  const recoRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recoData.filter((r) => {
      if (cls !== "all" && normalizeClassLabel(label(r.class_level)) !== cls) return false;
      if (subject !== "all" && (r.subject || "").toLowerCase() !== subject.toLowerCase()) return false;
      if (type !== "all" && r.resource_type !== type) return false;
      if (!q) return true;
      return `${r.title} ${r.subject ?? ""} ${r.class_level ?? ""}`.toLowerCase().includes(q);
    });
  }, [recoData, search, cls, subject, type]);
  const activeReco = RECO_FILTERS.find((f) => f.id === recoMode)!;
  const profiles = useUploaderProfiles(
    tab === "recommended" ? recoRows.map((r) => r.uploader_id) : rows.map((r) => r.uploader_id),
    view === "grid",
  );
  const shown = tab === "recommended" ? recoRows.length : rows.length;
  const gridClass = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
  const listClass = "grid grid-cols-1 gap-2 sm:grid-cols-2";

  const filtered = tab !== "all" || cls !== "all" || subject !== "all" || type !== "all" || search.trim() !== "";
  const clear = () => { setTab("all"); setRecoMode("for_you"); setCls("all"); setSubject("all"); setType("all"); setSearch(""); };

  const openRow = (r: TeacherResourceRow) =>
    setPreview({ ...r, class_level: r.class_name || "", file_path: r.file_path ?? null });
  const openReco = (r: RecommendedResource) =>
    setPreview({ ...r, class_level: r.class_level || "", source: "resources" });
  const download = (r: Previewable | TeacherResourceRow | RecommendedResource, source: "resources" | "school_resources") =>
    downloadResourceFile(r as any, source);

  return (
    <div className="space-y-4">
      <PageHeading
        title="Resources"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={
          <Button size="sm" className="rounded-xl" onClick={() => upload?.open("resource")}>
            <Upload className="mr-1.5 h-4 w-4" /> Upload Resource
          </Button>
        }
      />

      <SectionCard>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="w-full min-w-0 sm:w-auto">
            <TabsList className="flex h-9 w-full rounded-xl sm:inline-flex sm:w-auto">
              <TabsTrigger value="all" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">All</TabsTrigger>
              <TabsTrigger value="mine" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">My uploads</TabsTrigger>
              <TabsTrigger value="school" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">School</TabsTrigger>
              <TabsTrigger value="recommended" className="flex-1 gap-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">
                <Sparkles className="hidden h-3.5 w-3.5 min-[400px]:block" />Recommended
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resources…"
            className="h-9 min-w-0 flex-1 rounded-xl sm:max-w-xs"
          />
        </div>
        {tab === "recommended" && (
          <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Recommendation filter">
            {RECO_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRecoMode(f.id)}
                aria-pressed={recoMode === f.id}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  recoMode === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
        <div className="mb-3 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          <Select value={cls} onValueChange={setCls}>
            <SelectTrigger className="h-9 min-w-0 rounded-xl text-xs sm:w-40"><SelectValue placeholder="Class" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classOpts.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger className="h-9 min-w-0 rounded-xl text-xs sm:w-40"><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {subjectOpts.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="h-9 min-w-0 rounded-xl text-xs capitalize sm:w-40"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {typeOpts.map((t) => <SelectItem key={t} value={t} className="capitalize">{label(t)}</SelectItem>)}
            </SelectContent>
          </Select>
          {filtered && (
            <Button variant="ghost" size="sm" className="col-span-3 h-9 rounded-xl text-xs sm:col-span-1" onClick={clear}>Clear filters</Button>
          )}
        </div>

        {shown > 0 && !(tab === "recommended" ? reco.isLoading : resources.isLoading) && (
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{shown} resource{shown === 1 ? "" : "s"}</span>
            <ResourceViewToggle value={view} onChange={setView} />
          </div>
        )}

        {tab === "recommended" ? (
          reco.isLoading ? (
            <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
          ) : recoRows.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title={recoData.length ? "No recommendations match" : "No recommendations yet"}
              hint={recoData.length ? "Try clearing the filters." : activeReco.hint}
            />
          ) : view === "grid" ? (
            <div className={gridClass}>
              {recoRows.map((r) => (
                <ResourceCard
                  key={r.id}
                  resource={cardResource(r as any)}
                  uploaderProfile={r.uploader_id ? profiles.data?.[r.uploader_id] : undefined}
                  currentUserId={userId ?? undefined}
                  portal={{ tab: "recommended", meta: [r.class_level, r.subject, r.resource_type], reason: r.reason }}
                  onPreview={() => openReco(r)}
                  onDownload={() => download(r, "resources")}
                />
              ))}
            </div>
          ) : (
            <ul className={listClass}>
              {recoRows.map((r) => (
                <li key={r.id} className="min-w-0">
                  <button
                    onClick={() => openReco(r)}
                    className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-border/60 p-3 text-left transition-colors hover:bg-muted/50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary/10">
                      <FileText className="h-4 w-4 text-secondary" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.title}</span>
                      <span className="block truncate text-xs capitalize text-muted-foreground">
                        {[label(r.class_level), r.subject, label(r.resource_type)].filter(Boolean).join(" • ")} · {fmt(r.created_at)}
                      </span>
                      <span className="block truncate text-[11px] text-primary">{r.reason}</span>
                    </span>
                    <Badge variant="outline" className="hidden h-fit shrink-0 text-[10px] min-[400px]:inline-flex">Library</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : resources.isLoading ? (
          <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={BookOpen} title="No resources found" hint={filtered ? "Try clearing the filters." : "Resources you or your school upload appear here."} />
        ) : view === "grid" ? (
          <div className={gridClass}>
            {rows.map((r) => (
              <ResourceCard
                key={`${r.source}-${r.id}`}
                resource={cardResource(r)}
                uploaderProfile={
                  (r.uploader_id && profiles.data?.[r.uploader_id]) ||
                  profileFromName(r.uploader_id, r.mine ? fullName || "" : r.ownership === "school" ? "School staff" : "")
                }
                currentUserId={userId ?? undefined}
                fileBucket={r.source === "school_resources" ? "school-resources" : "library-resources"}
                libraryEngagement={r.source === "resources"}
                portal={{ tab, meta: [r.class_name, r.subject, r.resource_type] }}
                onPreview={() => openRow(r)}
                onDownload={() => download(r, r.source)}
              />
            ))}
          </div>
        ) : (
          <ul className={listClass}>
            {rows.map((r) => (
              <li key={`${r.source}-${r.id}`} className="min-w-0">
                <button
                  onClick={() => openRow(r)}
                  className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-border/60 p-3 text-left transition-colors hover:bg-muted/50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <FileText className="h-4 w-4 text-primary" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.title}</span>
                    <span className="block truncate text-xs capitalize text-muted-foreground">
                      {[r.class_name, r.subject, label(r.resource_type)].filter(Boolean).join(" • ")} · {fmt(r.created_at)}
                    </span>
                    {r.ownership === "school" && (
                      <span className="block truncate text-[11px] text-muted-foreground">By: {r.mine ? fullName : "School staff"}</span>
                    )}
                  </span>
                  <Badge variant={r.ownership === "school" ? "default" : "outline"} className="h-fit max-w-[40%] shrink-0 truncate text-[10px]">
                    {r.ownership === "school" ? workspace?.school?.name ?? "School" : "My Profile"}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {preview && (
        <ResourcePreview
          bucket={preview.source === "school_resources" ? "school-resources" : "library-resources"}
          resource={{
            id: preview.id,
            title: preview.title,
            class_level: preview.class_level,
            resource_type: preview.resource_type || "",
            subject: preview.subject || "",
            source_name: preview.source_name || "",
            file_path: preview.file_path || "",
            file_type: preview.file_type || "",
            file_size: preview.file_size || 0,
            created_at: preview.created_at,
            download_count: preview.download_count ?? 0,
            is_free: preview.is_free,
            price: preview.price,
            uploader_id: preview.uploader_id || undefined,
          } as any}
          onClose={() => setPreview(null)}
          onDownload={() => download(preview, preview.source)}
        />
      )}
    </div>
  );
};

export default TeacherResources;
