import { useNavigationReset } from '@/hooks/useNavigationReset';
import { useNavigationState } from '@/hooks/useNavigationState';
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import VideoShareDialog from "@/components/videos/VideoShareDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus, Search, Filter, ArrowUpDown, Pencil, BarChart3, MessageSquare,
  ExternalLink, MoreVertical, Eye, EyeOff, Archive, Trash2, Copy,
  Clock, Globe, Lock, Users2, ChevronLeft, ChevronRight, Video as VideoIcon,
  CheckCircle2, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { EditVideoDialog } from "@/components/studio/EditVideoDialog";
import PaginationControls from "@/components/ui/pagination-controls";
import { MANAGEMENT_PAGE_SIZE } from "@/hooks/usePagination";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";
import { useSchoolContentScope, useUploaderNames } from "@/hooks/useSchoolContentScope";
import { useCreatorUpload } from "@/components/creator/CreatorUploadProvider";

/* ------------------------- helpers ------------------------- */
function fmtDur(s?: number | null) {
  if (!s || !isFinite(s)) return null;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric",
  });
}
function timeAgo(iso?: string | null) {
  if (!iso) return "";
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24); if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7); if (w < 5) return `${w}w ago`;
  const mo = Math.floor(d / 30); if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
}
function fmtNum(n?: number | null) {
  const v = n ?? 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return `${v}`;
}

type StatusKey = "all" | "published" | "scheduled" | "draft" | "hidden" | "archived";
type VisibilityKey = "all" | "public" | "unlisted" | "private";

const PAGE_SIZE = MANAGEMENT_PAGE_SIZE;

/* ------------------------- component ------------------------- */
export default function StudioVideos() {
  const { channel } = useStudioChannel();
  const { requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();
  // Inside the creator portal uploads open in-page instead of navigating away.
  const creatorUpload = useCreatorUpload();
  const inCreator = !!creatorUpload;
  const startUpload = () => {
    if (creatorUpload) creatorUpload.open("video");
    else if (requireApproval()) navigate("/studio/videos/upload");
  };
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [q, setQ] = useNavigationState("pages/studio/StudioVideos.tsx.q", "");
  const [status, setStatus] = useNavigationState<StatusKey>("pages/studio/StudioVideos.tsx.status", "all");
  const [visibility, setVisibility] = useNavigationState<VisibilityKey>("pages/studio/StudioVideos.tsx.visibility", "all");
  const [sort, setSort] = useNavigationState<"created_desc" | "created_asc" | "views_desc" | "likes_desc">("pages/studio/StudioVideos.tsx.sort", "created_desc");
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useNavigationState("pages/studio/StudioVideos.tsx.page", 1);
  const [now, setNow] = useState(Date.now());
  const [editVideoId, setEditVideoId] = useState<string | null>(null);
  const [shareVideo, setShareVideo] = useState<any>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const {
    scope, setScope, schoolFilter, setSchoolFilter, schools, schoolIds, schoolNameById, hasSchoolTargets, key: scopeKey,
  } = useSchoolContentScope();

  // Teacher channels are pinned to one school, but teachers still need access
  // to their own personal (My Profile) uploads from the Studio.
  const isTeacherChannel = channel?.type === "teacher";
  const [teacherScope, setTeacherScope] = useNavigationState<"mine" | "schools">("pages/studio/StudioVideos.tsx.teacherScope", "mine");
  const effScope = isTeacherChannel ? teacherScope : scope;
  const setEffScope = isTeacherChannel ? setTeacherScope : setScope;
  const showScopeTabs = isTeacherChannel || (channel?.type === "personal" && hasSchoolTargets);
  const isSchoolChannel = channel?.type === "school";
  const [schoolTab, setSchoolTab] = useNavigationState<"admin" | "teachers">("pages/studio/StudioVideos.tsx.schoolTab", "admin");

  const { data: schoolAdminIds = [] } = useQuery({
    queryKey: ["studio-school-admin-ids", channel?.refId],
    enabled: isSchoolChannel && !!channel?.refId,
    queryFn: async () => {
      // Backend-authoritative admin list (owner + appointed administrators).
      // Teaching assignments never change an account's role.
      const { data } = await (supabase as any).rpc("school_admin_user_ids", { _school_id: channel!.refId! });
      return ((data as any[]) || []).map((r: any) => (typeof r === "string" ? r : r.user_id)).filter(Boolean);
    },
  });


  const { data: allVideos = [], isLoading } = useQuery({
    queryKey: ["studio-videos-list", channel?.id, showScopeTabs ? `${effScope}:${scopeKey}` : "channel"],
    enabled: !!channel?.refId,
    queryFn: async () => {
      let qb: any = supabase
        .from("videos")
        .select("id,title,description,thumbnail_url,status,visibility,scheduled_at,published_at,views_count,likes_count,comments_count,created_at,processing_status,school_id,published_school_id,user_id,deleted,duration_seconds,copyright_acknowledged_at,is_draft,allow_comments,category");
      if (channel?.type === "school") qb = qb.eq("school_id", channel.refId!);
      else if (isTeacherChannel && effScope === "schools") qb = qb.eq("school_id", channel!.schoolId!).eq("user_id", channel!.refId!);
      else if (!isTeacherChannel && showScopeTabs && effScope === "schools") {
        if (!schoolIds.length) return [];
        qb = qb.eq("user_id", channel!.refId!).in("school_id", schoolIds);
      } else {
        // Personal content only — school-owned uploads live on the school channel.
        qb = qb.eq("user_id", channel!.refId!).is("school_id", null).is("published_school_id", null);
      }
      const { data, error } = await qb.eq("deleted", false).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const videos = useMemo(() => {
    if (!isSchoolChannel) return allVideos;
    return (allVideos as any[]).filter((v) => {
      const byAdmin = !!v.user_id && schoolAdminIds.includes(v.user_id);
      return schoolTab === "admin" ? byAdmin : !byAdmin;
    });
  }, [allVideos, isSchoolChannel, schoolTab, schoolAdminIds]);



  const uploaderNames = useUploaderNames(videos.map((v: any) => v.user_id));
  const schoolIdOf = (v: any): string | null => v.school_id ?? v.published_school_id ?? null;
  /**
   * Teachers can edit school content and see its analytics, but only school
   * administrators (the school channel owner) may delete it. Enforced in RLS too.
   */
  const canDelete = (v: any) => !schoolIdOf(v) || channel?.type === "school";

  const deriveState = (v: any): { key: "published" | "scheduled" | "draft" | "hidden" | "archived"; label: string } => {
    const s = (v.status || "").toLowerCase();
    if (s === "archived") return { key: "archived", label: "Archived" };
    if (s === "hidden") return { key: "hidden", label: "Hidden" };
    if (v.is_draft || s === "draft") return { key: "draft", label: "Draft" };
    if (s === "scheduled" && v.scheduled_at && new Date(v.scheduled_at).getTime() > now) {
      return { key: "scheduled", label: "Scheduled" };
    }
    return { key: "published", label: "Published" };
  };

  const filtered = useMemo(() => {
    let list = videos.filter((v: any) => {
      if (q && !`${v.title ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      const st = deriveState(v).key;
      if (status !== "all" && st !== status) return false;
      const vis = (v.visibility ?? "public").toLowerCase();
      if (visibility !== "all" && vis !== visibility) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "created_asc": return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "views_desc": return (b.views_count ?? 0) - (a.views_count ?? 0);
        case "likes_desc": return (b.likes_count ?? 0) - (a.likes_count ?? 0);
        default: return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });
    return list;
  }, [videos, q, status, visibility, sort, now]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const clampedPage = Math.min(page, pageCount);
  const rows = filtered.slice((clampedPage - 1) * PAGE_SIZE, clampedPage * PAGE_SIZE);
  useNavigationReset(() => { setPage(1); }, [q, status, visibility, sort]);

  const allSelected = rows.length > 0 && rows.every((r: any) => selected.includes(r.id));
  const toggleAll = () => {
    if (allSelected) setSelected((s) => s.filter((id) => !rows.some((r: any) => r.id === id)));
    else setSelected((s) => Array.from(new Set([...s, ...rows.map((r: any) => r.id)])));
  };
  const toggleOne = (id: string) =>
    setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);

  const bulk = async (action: "publish" | "hide" | "archive" | "delete") => {
    if (!selected.length) return;
    try {
      if (action === "delete") {
        const deletable = selected.filter((id) => canDelete(videos.find((v: any) => v.id === id)));
        if (!deletable.length) {
          toast.error("Only school administrators can delete school-owned videos");
          return;
        }
        if (deletable.length < selected.length) {
          toast.info("School-owned videos were skipped — only school administrators can delete them");
        }
        const { error } = await supabase.from("videos").update({ deleted: true }).in("id", deletable);
        if (error) throw error;
      } else {
        const newStatus = action === "publish" ? "published" : action === "hide" ? "hidden" : "archived";
        const { error } = await supabase.from("videos").update({ status: newStatus }).in("id", selected);
        if (error) throw error;
      }
      toast.success(`${selected.length} video(s) updated`);
      setSelected([]);
      qc.invalidateQueries({ queryKey: ["studio-videos-list"] });
    } catch (e: any) {
      toast.error(e.message ?? "Bulk action failed");
    }
  };

  const changeVisibility = async (id: string, vis: string) => {
    const { error } = await supabase.from("videos").update({ visibility: vis }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Visibility updated");
    qc.invalidateQueries({ queryKey: ["studio-videos-list"] });
  };

  const deleteOne = async (id: string) => {
    const { error } = await supabase.from("videos").update({ deleted: true }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Video deleted");
    qc.invalidateQueries({ queryKey: ["studio-videos-list"] });
  };

  const VisIcon = ({ v }: { v: string }) => {
    const key = (v || "public").toLowerCase();
    if (key === "private") return <Lock className="h-3.5 w-3.5" />;
    if (key === "unlisted") return <Users2 className="h-3.5 w-3.5" />;
    return <Globe className="h-3.5 w-3.5" />;
  };

  /* ------------------------- render ------------------------- */
  return (
    <div className="space-y-4">
      {approvalDialog}
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Channel content</h1>
          <p className="text-sm text-muted-foreground">Manage every video on your channel.</p>
        </div>
        <Button onClick={startUpload}>
          <Plus className="h-4 w-4 mr-1" />Upload video
        </Button>
      </div>

      {/* Personal vs school scope (only for users authorized by at least one school) */}
      {showScopeTabs && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border p-1">
            <button
              type="button"
              onClick={() => setEffScope("mine")}
              className={cn("px-3 py-1.5 text-sm rounded-md transition-colors", effScope === "mine" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
            >My videos</button>
            <button
              type="button"
              onClick={() => setEffScope("schools")}
              className={cn("px-3 py-1.5 text-sm rounded-md transition-colors", effScope === "schools" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
            >All school videos</button>
          </div>
          {effScope === "schools" && !isTeacherChannel && (
            <Select value={schoolFilter} onValueChange={setSchoolFilter}>
              <SelectTrigger className="h-9 w-[220px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All schools</SelectItem>
                {schools.map((s) => (
                  <SelectItem key={s.schoolId} value={s.schoolId}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

      )}

      {isSchoolChannel && (
        <div className="inline-flex rounded-lg border p-1">
          <button
            type="button"
            onClick={() => setSchoolTab("admin")}
            className={cn("px-3 py-1.5 text-sm rounded-md transition-colors", schoolTab === "admin" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
          >Admin Uploads</button>
          <button
            type="button"
            onClick={() => setSchoolTab("teachers")}
            className={cn("px-3 py-1.5 text-sm rounded-md transition-colors", schoolTab === "teachers" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
          >Teachers' Uploads</button>
        </div>
      )}



      {/* Toolbar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Filter by title…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9 h-9" />
          </div>
          <Select value={status} onValueChange={(v) => setStatus(v as StatusKey)}>
            <SelectTrigger className="w-[150px] h-9"><Filter className="h-3.5 w-3.5 mr-1" /><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="hidden">Hidden</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Select value={visibility} onValueChange={(v) => setVisibility(v as VisibilityKey)}>
            <SelectTrigger className="w-[140px] h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All visibility</SelectItem>
              <SelectItem value="public">Public</SelectItem>
              <SelectItem value="unlisted">Unlisted</SelectItem>
              <SelectItem value="private">Private</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as any)}>
            <SelectTrigger className="w-[170px] h-9"><ArrowUpDown className="h-3.5 w-3.5 mr-1" /><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="created_desc">Newest first</SelectItem>
              <SelectItem value="created_asc">Oldest first</SelectItem>
              <SelectItem value="views_desc">Most views</SelectItem>
              <SelectItem value="likes_desc">Most likes</SelectItem>
            </SelectContent>
          </Select>

          {selected.length > 0 && (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-muted-foreground">{selected.length} selected</span>
              <Button size="sm" variant="outline" onClick={() => bulk("publish")}><Eye className="h-4 w-4 mr-1" />Publish</Button>
              <Button size="sm" variant="outline" onClick={() => bulk("hide")}><EyeOff className="h-4 w-4 mr-1" />Hide</Button>
              <Button size="sm" variant="outline" onClick={() => bulk("archive")}><Archive className="h-4 w-4 mr-1" />Archive</Button>
              <Button size="sm" variant="destructive" onClick={() => bulk("delete")}><Trash2 className="h-4 w-4 mr-1" />Delete</Button>
            </div>
          )}
        </div>
      </Card>

      {/* Table (desktop / tablet) */}
      <Card className="overflow-hidden hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead className="bg-muted/40 text-muted-foreground text-[11px] uppercase tracking-wider">
              <tr>
                <th className="p-3 text-left w-10">
                  <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                </th>
                <th className="p-3 text-left">Video</th>
                <th className="p-3 text-left w-[130px]">Restrictions</th>
                <th className="p-3 text-left w-[140px]">Visibility</th>
                <th className="p-3 text-left w-[150px]">Date</th>
                <th className="p-3 text-right w-[90px]">Views</th>
                <th className="p-3 text-right w-[110px]">Comments</th>
                <th className="p-3 text-right w-[90px]">Likes</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={8} className="p-10 text-center text-muted-foreground text-sm">Loading videos…</td></tr>
              )}
              {!isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-12 text-center">
                    <VideoIcon className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                    <div className="font-medium mb-1">No videos match your filters</div>
                    <div className="text-sm text-muted-foreground mb-4">Try adjusting the filters, or upload your first video.</div>
                    <Button size="sm" onClick={startUpload}>
                      <Plus className="h-4 w-4 mr-1" />Upload video
                    </Button>
                  </td>
                </tr>
              )}
              {rows.map((v: any) => {
                const state = deriveState(v);
                const dur = fmtDur(v.duration_seconds);
                const publishedAt = v.published_at || v.created_at;
                const dateLine = state.key === "scheduled"
                  ? { top: "Scheduled", bottom: fmtDate(v.scheduled_at) }
                  : state.key === "draft"
                    ? { top: "Draft", bottom: fmtDate(v.created_at) }
                    : { top: fmtDate(publishedAt), bottom: state.label };
                const vis = (v.visibility ?? "public").toLowerCase();
                const restrictionOk = !!v.copyright_acknowledged_at;
                return (
                  <tr key={v.id} className="border-t hover:bg-muted/30 align-top">
                    <td className="p-3 pt-4">
                      <Checkbox checked={selected.includes(v.id)} onCheckedChange={() => toggleOne(v.id)} />
                    </td>
                    <td className="p-3">
                      <div className="flex gap-3 min-w-0">
                        <div className="relative w-[120px] h-[68px] shrink-0 rounded overflow-hidden bg-muted">
                          {v.thumbnail_url ? (
                            <img src={v.thumbnail_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                              <VideoIcon className="h-5 w-5" />
                            </div>
                          )}
                          {dur && (
                            <span className="absolute bottom-1 right-1 px-1 py-0.5 text-[10px] rounded bg-black/80 text-white font-medium">
                              {dur}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-foreground line-clamp-2">{v.title || "Untitled"}</div>
                          {schoolIdOf(v) && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Badge variant="secondary" className="text-[10px]">
                                {schoolNameById[schoolIdOf(v)!] ?? "School"}
                              </Badge>
                              <span>By: {uploaderNames[v.user_id] || "—"}</span>
                            </div>
                          )}
                          {v.description && (
                            <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{v.description}</div>
                          )}
                          <div className="mt-1.5 flex items-center gap-0.5 opacity-70 hover:opacity-100 transition-opacity">
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit" onClick={() => setEditVideoId(v.id)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {!inCreator && (
                              <Button size="icon" variant="ghost" className="h-7 w-7" title="Analytics" onClick={() => navigate(`/studio/analytics?video=${v.id}`)}>
                                <BarChart3 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="Comments" onClick={() => navigate(`${inCreator ? "/creator" : "/studio"}/comments?video=${v.id}`)}>
                              <MessageSquare className="h-3.5 w-3.5" />
                            </Button>
                            <Button asChild size="icon" variant="ghost" className="h-7 w-7" title="View on SOMA KONNECT">
                              <Link to={`/videos?id=${v.id}`} target="_blank"><ExternalLink className="h-3.5 w-3.5" /></Link>
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button size="icon" variant="ghost" className="h-7 w-7" title="More"><MoreVertical className="h-3.5 w-3.5" /></Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start">
                                <DropdownMenuItem onClick={() => { setShareVideo(v); }}>
                                  <Copy className="h-4 w-4 mr-2" />Share
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => changeVisibility(v.id, vis === "public" ? "private" : "public")}>
                                  {vis === "public" ? <Lock className="h-4 w-4 mr-2" /> : <Globe className="h-4 w-4 mr-2" />}
                                  {vis === "public" ? "Make private" : "Make public"}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => supabase.from("videos").update({ status: "archived" }).eq("id", v.id).then(() => { qc.invalidateQueries({ queryKey: ["studio-videos-list"] }); toast.success("Archived"); })}>
                                  <Archive className="h-4 w-4 mr-2" />Archive
                                </DropdownMenuItem>
                                {canDelete(v) && <DropdownMenuSeparator />}
                                {canDelete(v) && (
                                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deleteOne(v.id)}>
                                    <Trash2 className="h-4 w-4 mr-2" />Delete forever
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      {restrictionOk ? (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />None
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-600">
                          <AlertTriangle className="h-3.5 w-3.5" />Copyright check
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <Select value={vis} onValueChange={(val) => changeVisibility(v.id, val)}>
                        <SelectTrigger className="h-8 w-[130px] text-xs">
                          <div className="flex items-center gap-1.5"><VisIcon v={vis} /><SelectValue /></div>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="public">Public</SelectItem>
                          <SelectItem value="unlisted">Unlisted</SelectItem>
                          <SelectItem value="private">Private</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="p-3 text-xs">
                      <div className={cn(
                        "font-medium",
                        state.key === "scheduled" && "text-amber-600",
                        state.key === "draft" && "text-muted-foreground",
                      )}>{dateLine.top}</div>
                      <div className="text-muted-foreground flex items-center gap-1">
                        {state.key === "scheduled" && <Clock className="h-3 w-3" />}
                        {dateLine.bottom}
                      </div>
                    </td>
                    <td className="p-3 text-right tabular-nums">{fmtNum(v.views_count)}</td>
                    <td className="p-3 text-right tabular-nums">{fmtNum(v.comments_count)}</td>
                    <td className="p-3 text-right tabular-nums">{fmtNum(v.likes_count)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mobile list */}
      <div className="md:hidden space-y-2">
        {isLoading && <Card className="p-6 text-center text-sm text-muted-foreground">Loading…</Card>}
        {!isLoading && rows.length === 0 && (
          <Card className="p-8 text-center">
            <VideoIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <div className="text-sm font-medium">No videos</div>
            <Button size="sm" className="mt-3" onClick={startUpload}><Plus className="h-4 w-4 mr-1" />Upload</Button>
          </Card>
        )}
        {rows.map((v: any) => {
          const state = deriveState(v);
          const dur = fmtDur(v.duration_seconds);
          const vis = (v.visibility ?? "public").toLowerCase();
          return (
            <Card key={v.id} className="p-3">
              <div className="flex gap-3">
                <div className="relative w-[112px] h-[64px] shrink-0 rounded overflow-hidden bg-muted">
                  {v.thumbnail_url && <img src={v.thumbnail_url} className="w-full h-full object-cover" alt="" loading="lazy" />}
                  {dur && <span className="absolute bottom-1 right-1 px-1 py-0.5 text-[10px] rounded bg-black/80 text-white">{dur}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium line-clamp-2">{v.title}</div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <Badge variant="secondary" className="text-[10px] capitalize">{state.label}</Badge>
                    <span className="inline-flex items-center gap-1"><VisIcon v={vis} />{vis}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                    <span>{fmtNum(v.views_count)} views</span>
                    <span>{fmtNum(v.comments_count)} cmts</span>
                    <span>{fmtNum(v.likes_count)} likes</span>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0"><MoreVertical className="h-4 w-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditVideoId(v.id)}><Pencil className="h-4 w-4 mr-2" />Edit</DropdownMenuItem>
                    {!inCreator && <DropdownMenuItem onClick={() => navigate(`/studio/analytics?video=${v.id}`)}><BarChart3 className="h-4 w-4 mr-2" />Analytics</DropdownMenuItem>}
                    <DropdownMenuItem onClick={() => navigate(`${inCreator ? "/creator" : "/studio"}/comments?video=${v.id}`)}><MessageSquare className="h-4 w-4 mr-2" />Comments</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => window.open(`/videos?id=${v.id}`, "_blank")}><ExternalLink className="h-4 w-4 mr-2" />View public</DropdownMenuItem>
                    {canDelete(v) && <DropdownMenuSeparator />}
                    {canDelete(v) && (
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deleteOne(v.id)}><Trash2 className="h-4 w-4 mr-2" />Delete</DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Pagination */}
      <PaginationControls
        page={clampedPage}
        totalPages={pageCount}
        onPageChange={setPage}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
      />

      <VideoShareDialog
        isOpen={!!shareVideo}
        onClose={() => setShareVideo(null)}
        video={shareVideo}
      />

      <EditVideoDialog
        videoId={editVideoId}
        onClose={() => setEditVideoId(null)}
        onSaved={() => qc.invalidateQueries({ queryKey: ["studio-videos-list"] })}
      />
    </div>
  );
}
