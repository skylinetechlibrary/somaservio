import { useNavigationState } from '@/hooks/useNavigationState';
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { useSchoolContentScope, useUploaderNames, type ContentScope } from "@/hooks/useSchoolContentScope";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { FileText, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, MANAGEMENT_PAGE_SIZE } from "@/hooks/usePagination";
import { useCreatorUpload } from "@/components/creator/CreatorUploadProvider";
import { useCurrentUserId } from "@/hooks/useCreatorDashboard";

export default function StudioResources() {
  const { channel } = useStudioChannel();
  // Creator portal: always list every resource the signed-in creator uploaded.
  const creatorUpload = useCreatorUpload();
  const inCreator = !!creatorUpload;
  const currentUserId = useCurrentUserId();
  const ownerId = inCreator ? currentUserId : channel?.refId;

  const {
    scope, setScope, schoolFilter, setSchoolFilter, schools, schoolIds, schoolNameById, hasSchoolTargets, key: scopeKey,
  } = useSchoolContentScope();

  // Teacher channels are pinned to one school, but teachers still need to reach
  // their own personal (My Profile) uploads from the Studio.
  const isTeacherChannel = channel?.type === "teacher";
  const [teacherScope, setTeacherScope] = useNavigationState<ContentScope>("pages/studio/StudioResources.tsx.teacherScope", "mine");
  const effScope: ContentScope = isTeacherChannel ? teacherScope : scope;
  const setEffScope = isTeacherChannel ? setTeacherScope : setScope;
  const showScopeTabs = !inCreator && (isTeacherChannel || (channel?.type === "personal" && hasSchoolTargets));
  const isSchoolChannel = !inCreator && channel?.type === "school";
  /** School channel: "admin" = uploads by the school's own admins, "teachers" = everything else. */
  const [schoolTab, setSchoolTab] = useNavigationState<"admin" | "teachers">("pages/studio/StudioResources.tsx.schoolTab", "admin");

  const { data: schoolAdminIds = [] } = useQuery({
    queryKey: ["studio-school-admin-ids", channel?.refId],
    enabled: isSchoolChannel && !!channel?.refId,
    queryFn: async () => {
      // Backend-authoritative: only owner/appointed administrators are returned,
      // and only if the caller may manage this school. A teaching assignment
      // never turns a school admin into a teacher (or vice versa).
      const { data } = await (supabase as any).rpc("school_admin_user_ids", { _school_id: channel!.refId! });
      return ((data as any[]) || []).map((r: any) => (typeof r === "string" ? r : r.user_id)).filter(Boolean);
    },
  });


  const { data: schoolOwnerId } = useQuery({
    queryKey: ["studio-school-owner", channel?.id],
    enabled: isSchoolChannel && !!channel?.refId,
    queryFn: async () => {
      const { data } = await supabase.from("schools").select("owner_id").eq("id", channel!.refId!).maybeSingle();
      return data?.owner_id ?? null;
    },
  });

  const { data: allResources = [] } = useQuery({
    queryKey: ["studio-resources-list", inCreator ? `creator:${ownerId}` : channel?.id, schoolOwnerId, showScopeTabs ? `${effScope}:${scopeKey}` : "channel"],
    enabled: !!ownerId && (!isSchoolChannel || !!schoolOwnerId),
    staleTime: inCreator ? 0 : undefined,
    queryFn: async () => {
      let qb: any = supabase.from("resources").select("*");
      if (inCreator) {
        qb = qb.or(`uploader_id.eq.${ownerId},uploaded_by_user_id.eq.${ownerId}`);
      } else if (channel?.type === "school") {
        // Everything published under this school, no matter which teacher uploaded it.
        qb = qb.eq("published_school_id", channel.refId!);
      } else if (isTeacherChannel && effScope === "schools") {
        qb = qb
          .eq("published_school_id", channel!.schoolId!)
          .or(`uploader_id.eq.${ownerId},uploaded_by_user_id.eq.${ownerId}`);
      } else if (!isTeacherChannel && showScopeTabs && effScope === "schools") {
        if (!schoolIds.length) return [];
        qb = qb
          .in("published_school_id", schoolIds)
          .or(`uploader_id.eq.${ownerId},uploaded_by_user_id.eq.${ownerId}`);
      } else {
        qb = qb
          .is("published_school_id", null)
          .or(`uploader_id.eq.${ownerId},uploaded_by_user_id.eq.${ownerId}`);
      }
      const { data } = await qb.order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const resources = useMemo(() => {
    if (!isSchoolChannel) return allResources;
    return (allResources as any[]).filter((r) => {
      const uploader = r.uploader_id ?? r.uploaded_by_user_id;
      const byAdmin = !!uploader && schoolAdminIds.includes(uploader);
      return schoolTab === "admin" ? byAdmin : !byAdmin;
    });
  }, [allResources, isSchoolChannel, schoolTab, schoolAdminIds]);



  const uploaderNames = useUploaderNames(
    resources.map((r: any) => r.uploader_id ?? r.uploaded_by_user_id),
  );

  const { page, setPage, totalPages, pageItems, total } = usePagination(resources, {
    pageSize: MANAGEMENT_PAGE_SIZE,
    resetKey: `${channel?.id}:${scopeKey}:${resources.length}`,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Resources</h1>
          <p className="text-sm text-muted-foreground">PDFs, e-books, past papers, workbooks and more.</p>
        </div>
        {inCreator ? (
          <Button onClick={() => creatorUpload!.open("resource")}><Plus className="h-4 w-4 mr-1" />Upload resource</Button>
        ) : (
          <Button asChild><Link to="/library"><Plus className="h-4 w-4 mr-1" />Upload resource</Link></Button>
        )}
      </div>

      {showScopeTabs && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border p-1">
            <button
              type="button"
              onClick={() => setEffScope("mine")}
              className={cn("px-3 py-1.5 text-sm rounded-md transition-colors", effScope === "mine" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
            >My resources</button>
            <button
              type="button"
              onClick={() => setEffScope("schools")}
              className={cn("px-3 py-1.5 text-sm rounded-md transition-colors", effScope === "schools" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
            >All school resources</button>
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




      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {resources.length === 0 && (
          <Card className="p-10 col-span-full text-center">
            <FileText className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
            <div className="font-medium">No resources yet</div>
            <div className="text-sm text-muted-foreground mb-4">{inCreator ? "Upload your first resource without leaving this page." : "Use the Library upload to add your first resource."}</div>
            {inCreator ? (
              <Button onClick={() => creatorUpload!.open("resource")}><Plus className="h-4 w-4 mr-1" />Upload</Button>
            ) : (
              <Button asChild><Link to="/library"><Plus className="h-4 w-4 mr-1" />Upload</Link></Button>
            )}
          </Card>
        )}
        {pageItems.map((r: any) => {
          const uploaderId = r.uploader_id ?? r.uploaded_by_user_id;
          return (
            <Card key={r.id} className="p-4">
              <div className="font-medium truncate">{r.title}</div>
              <div className="text-xs text-muted-foreground mt-1">{r.resource_type} · {r.subject ?? "—"}</div>
              {r.published_school_id && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Badge variant="secondary" className="text-[10px]">
                    {schoolNameById[r.published_school_id] ?? "School"}
                  </Badge>
                  <span>By: {uploaderNames[uploaderId] || "—"}</span>
                </div>
              )}
              <div className="flex items-center justify-between mt-3 text-xs">
                <Badge variant="secondary">{r.status ?? "published"}</Badge>
                <span className="text-muted-foreground">{r.preview_count ?? 0} previews</span>
              </div>
            </Card>
          );
        })}
      </div>
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} totalItems={total} pageSize={MANAGEMENT_PAGE_SIZE} />
    </div>
  );
}
