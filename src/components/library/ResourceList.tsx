import { useState, useEffect, useCallback, useRef } from "react";
import { Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import ResourcePreview from "./ResourcePreview";
import ResourceShare from "./ResourceShare";
import ResourceCard from "./ResourceCard";
import DownloadChoiceDialog, { type DownloadChoice, type DownloadChoiceAttachment } from "./DownloadChoiceDialog";
import { getR2OrSignedUrl } from "@/lib/r2";
import type { FilterOptions } from "./AdvancedFilters";
import { dedupeById, stablePrimitiveKey } from "@/lib/stability";
import { useStableAsync } from "@/hooks/useStableAsync";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";
import type { ClassLevel, ResourceType } from "@/lib/constants";

interface Resource {
  id: string;
  title: string;
  class_level: string;
  resource_type: string;
  subject: string;
  term: string;
  source_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  thumbnail_path: string;
  created_at: string;
  download_count: number;
  uploader_id?: string;
  uploaded_by_user_id?: string;
}

interface UploaderProfile {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  is_verified?: boolean;
}

interface ResourceListProps {
  classLevel: ClassLevel | null;
  resourceType: ResourceType | null;
  subject: string | null;
  term: string | null;
  topic?: string | null;
  paperCategory?: string | null;
  searchQuery: string;
  educationLevel?: string | null;
  onCountChange?: (n: number) => void;
  hideInlineHeader?: boolean;
}

const ResourceList = ({ classLevel, resourceType, subject, term, topic, paperCategory, searchQuery, educationLevel, onCountChange, hideInlineHeader }: ResourceListProps) => {

  const [resources, setResources] = useState<Resource[]>([]);
  const [uploaderProfiles, setUploaderProfiles] = useState<Record<string, UploaderProfile>>({});
  const [relatedByResource, setRelatedByResource] = useState<Record<string, { id: string; title: string }[]>>({});
  const [attachmentsByResource, setAttachmentsByResource] = useState<Record<string, DownloadChoiceAttachment[]>>({});
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [shareResource, setShareResource] = useState<Resource | null>(null);
  const [user, setUser] = useState<any>(null);
  const [filters, setFilters] = useState<FilterOptions>({});
  const [examBoards, setExamBoards] = useState<{id: string;board_name: string;}[]>([]);
  const [downloadDialogFor, setDownloadDialogFor] = useState<Resource | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { run } = useStableAsync();
  const hasFetchedRef = useRef(false);
  const activeRequestKeyRef = useRef("");

  useEffect(() => {
    checkUser();
    loadExamBoards();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };

  const loadExamBoards = async () => {
    const { data } = await supabase.
    from('exam_boards').
    select('id, board_name').
    eq('is_verified', true);

    if (data) {
      setExamBoards(data);
    }
  };

  const fetchResources = useCallback(async () => {
    const requestKey = JSON.stringify({ classLevel, resourceType, subject, term, topic, paperCategory, searchQuery, filters, educationLevel });

    activeRequestKeyRef.current = requestKey;
    await run(async (signal) => {
      // Only show skeleton on first fetch — subsequent filter changes keep prior list visible
      if (!hasFetchedRef.current) setLoading(true);
      let query = supabase.
      from('resources').
      select('id, title, class_level, class_levels, resource_type, subject, subjects, term, source_name, source_type, source_ref_id, file_path, file_type, file_size, thumbnail_path, created_at, download_count, uploader_id, uploaded_by_user_id, like_count, preview_count, exam_board_id').
      eq('status', 'approved');

      // Filter by education level - get all class levels for this education level
      if (educationLevel && !classLevel) {
        const { CLASS_LEVELS_BY_EDUCATION } = await import("@/lib/constants");
        const levelClasses = CLASS_LEVELS_BY_EDUCATION[educationLevel as keyof typeof CLASS_LEVELS_BY_EDUCATION];
        if (levelClasses) {
          const classIds = levelClasses.map((c: any) => c.id);
          const overlapList = `{${classIds.join(',')}}`;
          query = query.or(`class_level.in.(${classIds.join(',')}),class_levels.ov.${overlapList}`);
        }
      }

      if (classLevel) {
        // Match legacy single class OR multi-class array contains this class
        query = query.or(`class_level.eq.${classLevel},class_levels.cs.{${classLevel}}`);
      }
      if (resourceType) {
        query = query.eq('resource_type', resourceType as any);
      }
      if (subject) {
        // Match legacy single subject, subjects array contains it, OR resource tagged as "all subjects"
        query = query.or(`subject.eq.${subject},subject.eq.all,subjects.cs.{"${subject}"}`);
      }
      if (term) {
        query = query.or(`term.eq.${term},term.eq.all`);
      }
      if (topic) {
        query = query.eq('topic', topic);
      }
      if (paperCategory) {
        query = (query as any).eq('paper_category', paperCategory);
      }



      if (searchQuery.trim()) {
        query = query.ilike('title', `%${searchQuery}%`);
      }

      // Apply advanced filters
      if (filters.fileType) {
        query = query.eq('file_type', filters.fileType);
      }

      if (filters.examBoardId) {
        query = query.eq('exam_board_id', filters.examBoardId);
      }

      if (filters.dateRange) {
        const now = new Date();
        let startDate = new Date();

        switch (filters.dateRange) {
          case 'today':
            startDate.setHours(0, 0, 0, 0);
            break;
          case 'week':
            startDate.setDate(now.getDate() - 7);
            break;
          case 'month':
            startDate.setDate(now.getDate() - 30);
            break;
          case 'year':
            startDate.setFullYear(now.getFullYear() - 1);
            break;
        }

        if (filters.dateRange !== 'all') {
          query = query.gte('created_at', startDate.toISOString());
        }
      }

      // Apply sorting
      switch (filters.sortBy) {
        case 'oldest':
          query = query.order('created_at', { ascending: true });
          break;
        case 'most_downloaded':
          query = query.order('download_count', { ascending: false });
          break;
        case 'title_asc':
          query = query.order('title', { ascending: true });
          break;
        case 'title_desc':
          query = query.order('title', { ascending: false });
          break;
        default:
          query = query.order('created_at', { ascending: false });
      }

      const { data, error } = await query.abortSignal(signal);

      if (error) {
        throw error;
      }

      const deduped = dedupeById(data || []);
      setResources(deduped);
      onCountChange?.(deduped.length);

      // Fetch uploader profiles
      if (data && data.length > 0) {
        const uploaderIds = [...new Set(
          deduped.map((r) => r.uploader_id || r.uploaded_by_user_id).filter(Boolean)
        )] as string[];

        if (uploaderIds.length > 0) {
          const { data: profiles } = await supabase.
          from('profiles').
          select('id, first_name, last_name, avatar_url, is_verified').
          in('id', uploaderIds).
          abortSignal(signal);

          if (profiles) {
            const profilesMap: Record<string, UploaderProfile> = {};
            profiles.forEach((p) => {
              profilesMap[p.id] = p;
            });
            setUploaderProfiles(profilesMap);
          }
        }
      } else {
        setUploaderProfiles({});
      }

      // Fetch attachments + related resources in parallel (best effort)
      if (deduped.length > 0) {
        const ids = deduped.map((r) => r.id);
        try {
          const [attRes, relRes] = await Promise.all([
            (supabase.from("resource_attachments" as any) as any)
              .select("id, parent_resource_id, title, attachment_type, file_path, file_type")
              .in("parent_resource_id", ids),
            (supabase.from("resource_relations" as any) as any)
              .select("source_resource_id, target_resource_id, resources:target_resource_id(id, title)")
              .in("source_resource_id", ids),
          ]);
          const attMap: Record<string, DownloadChoiceAttachment[]> = {};
          ((attRes?.data as any) || []).forEach((a: any) => {
            const key = a.parent_resource_id;
            (attMap[key] ||= []).push({
              id: a.id, title: a.title, attachment_type: a.attachment_type,
              file_path: a.file_path, file_type: a.file_type,
            });
          });
          const relMap: Record<string, { id: string; title: string }[]> = {};
          ((relRes?.data as any) || []).forEach((r: any) => {
            if (!r.resources) return;
            const key = r.source_resource_id;
            (relMap[key] ||= []).push({ id: r.resources.id, title: r.resources.title });
          });
          setAttachmentsByResource(attMap);
          setRelatedByResource(relMap);
        } catch (e) {
          console.warn("Failed to load attachments/relations", e);
        }
      } else {
        setAttachmentsByResource({});
        setRelatedByResource({});
      }
    }, { key: `resources:${requestKey}`, cancelPrevious: true }).catch((error) => {
      console.error('Error fetching resources:', error);
      toast({
        title: "Error",
        description: "Failed to load resources. Please try again.",
        variant: "destructive"
      });
    }).finally(() => {
      if (activeRequestKeyRef.current !== requestKey) return;
      setLoading(false);
      setHasFetched(true);
      hasFetchedRef.current = true;
    });
  }, [classLevel, resourceType, subject, term, topic, paperCategory, searchQuery, filters, educationLevel, onCountChange, run, toast]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  const downloadMainResource = async (resource: Resource) => {
    // Direct fetch to preserve binary integrity (invoke() can mis-parse binary bodies)
    const { data: sess } = await supabase.auth.getSession();
    const accessToken = sess?.session?.access_token;
    const supabaseUrl = (supabase as any).supabaseUrl || (import.meta as any).env?.VITE_SUPABASE_URL;
    const anonKey = (supabase as any).supabaseKey || (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY;

    const res = await fetch(`${supabaseUrl}/functions/v1/download-resource`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${accessToken || anonKey}`,
      },
      body: JSON.stringify({ resourceId: resource.id }),
    });

    if (!res.ok) {
      let msg = `Download failed (${res.status})`;
      try { const j = await res.json(); if (j?.error) msg = j.error; } catch {}
      throw new Error(msg);
    }

    const pathName = (resource.file_path || '').split('/').pop() || '';
    const ext = pathName.includes('.') ? (pathName.split('.').pop() || '').toLowerCase() : '';
    const titleHasExt = /\.[A-Za-z0-9]+$/.test(resource.title || '');
    let fileName = titleHasExt ? resource.title : ext ? `${resource.title}.${ext}` : resource.title;
    const cd = res.headers.get('Content-Disposition') || '';
    const m = /filename="?([^"]+)"?/i.exec(cd);
    if (m?.[1]) fileName = m[1];

    const serverMime = res.headers.get('Content-Type') || '';
    const mimeMap: Record<string, string> = {
      pdf: 'application/pdf', doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      csv: 'text/csv', txt: 'text/plain',
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
      zip: 'application/zip',
    };
    const mime = serverMime && !serverMime.includes('application/json')
      ? serverMime : (mimeMap[ext] || resource.file_type || 'application/octet-stream');

    const buffer = await res.arrayBuffer();
    const blob = new Blob([buffer], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    setResources((prev) => prev.map((r) =>
      r.id === resource.id ? { ...r, download_count: (r.download_count || 0) + 1 } : r
    ));
  };

  const downloadAttachment = async (att: DownloadChoiceAttachment) => {
    try {
      const signed = await getR2OrSignedUrl("library-resources", att.file_path, 3600);
      if (!signed) throw new Error("No URL");
      const r = await fetch(signed);
      const blob = await r.blob();
      const ext = (att.file_path.split('.').pop() || '').toLowerCase();
      const titleHasExt = /\.[A-Za-z0-9]+$/.test(att.title || '');
      const fileName = titleHasExt ? att.title : ext ? `${att.title}.${ext}` : att.title;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      console.error("Attachment download failed", e);
      throw e;
    }
  };

  const runDownload = async (resource: Resource, choice: DownloadChoice) => {
    const atts = attachmentsByResource[resource.id] || [];
    try {
      if (choice === "main" || choice === "both") {
        await downloadMainResource(resource);
      }
      if (choice === "attachments" || choice === "both") {
        for (const att of atts) {
          await downloadAttachment(att);
        }
      }
      toast({ title: "Downloaded", description: `${resource.title} downloaded.` });
    } catch (error: any) {
      if ((error?.message || '').includes('Download limit reached')) {
        toast({ title: "Download Limit Reached", description: "You have reached the maximum number of downloads for this resource.", variant: "destructive" });
        return;
      }
      console.error('Error downloading resource:', error);
      toast({ title: "Download Error", description: "Failed to download. Please try again.", variant: "destructive" });
    }
  };

  const handleDownload = async (resource: Resource) => {
    if (!user) {
      toast({ title: "Login Required", description: "Please login to download resources.", variant: "destructive" });
      navigate("/auth");
      return;
    }
    const atts = attachmentsByResource[resource.id] || [];
    if (atts.length > 0) {
      setDownloadDialogFor(resource);
      return;
    }
    await runDownload(resource, "main");
  };

  const handlePreview = (resource: Resource) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to view resources.",
        variant: "destructive"
      });
      navigate("/auth");
      return;
    }
    setSelectedResource(resource);
  };

  const openRelatedById = (id: string) => {
    const found = resources.find((r) => r.id === id);
    if (found) { setSelectedResource(found); return; }
    // Fallback: fetch it directly
    (async () => {
      const { data } = await (supabase.from("resources") as any).select("*").eq("id", id).maybeSingle();
      if (data) setSelectedResource(data as any);
    })();
  };

  if (selectedResource) {
    return (
      <>
        <ResourcePreview
          resource={selectedResource}
          onClose={() => setSelectedResource(null)}
          onDownload={() => handleDownload(selectedResource)}
          onSelectRelated={openRelatedById}
        />
        <DownloadChoiceDialog
          open={!!downloadDialogFor}
          onOpenChange={(o) => !o && setDownloadDialogFor(null)}
          resourceTitle={downloadDialogFor?.title || ''}
          attachments={downloadDialogFor ? (attachmentsByResource[downloadDialogFor.id] || []) : []}
          onConfirm={(choice) => { if (downloadDialogFor) runDownload(downloadDialogFor, choice); }}
        />
      </>
    );
  }

  if (shareResource) {
    return (
      <div>
        <ResourceShare resource={shareResource} />
        <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShareResource(null)} />
      </div>);

  }

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={stablePrimitiveKey('resource-skeleton', i)}
            className="flex items-center gap-3 p-3 rounded-lg bg-card border border-border animate-pulse"
          >
            <div className="h-12 w-12 rounded-md bg-muted flex-shrink-0" />
            <div className="flex-1 space-y-2 min-w-0">
              <div className="h-3 w-3/4 rounded bg-muted" />
              <div className="h-2 w-1/2 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>);

  }

  if (resources.length === 0) {
    return (
      <div className="text-center py-12">
        <Search className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-medium text-muted-foreground mb-2">
          {searchQuery ? "No matching resources found" : "No resources available"}
        </h3>
        <p className="text-muted-foreground">
          {searchQuery ?
          `No resources found matching "${searchQuery}"` :
          "Be the first to upload resources to the library"
          }
        </p>
      </div>);

  }

  return (
    <>
      <PaginatedResources
        resources={resources}
        uploaderProfiles={uploaderProfiles}
        relatedByResource={relatedByResource}
        attachmentsByResource={attachmentsByResource}
        userId={user?.id}
        hideInlineHeader={hideInlineHeader}
        onPreview={handlePreview}
        onDownload={handleDownload}
        onOpenRelated={openRelatedById}
        resetKey={JSON.stringify({ classLevel, resourceType, subject, term, topic, paperCategory, searchQuery, filters, educationLevel })}
      />
      <DownloadChoiceDialog
        open={!!downloadDialogFor}
        onOpenChange={(o) => !o && setDownloadDialogFor(null)}
        resourceTitle={downloadDialogFor?.title || ''}
        attachments={downloadDialogFor ? (attachmentsByResource[downloadDialogFor.id] || []) : []}
        onConfirm={(choice) => { if (downloadDialogFor) runDownload(downloadDialogFor, choice); }}
      />
    </>
  );
};

interface PaginatedResourcesProps {
  resources: Resource[];
  uploaderProfiles: Record<string, UploaderProfile>;
  relatedByResource: Record<string, { id: string; title: string }[]>;
  attachmentsByResource: Record<string, DownloadChoiceAttachment[]>;
  userId?: string;
  hideInlineHeader?: boolean;
  onPreview: (r: Resource) => void;
  onDownload: (r: Resource) => void;
  onOpenRelated: (id: string) => void;
  resetKey: string;
}

const PaginatedResources = ({ resources, uploaderProfiles, relatedByResource, attachmentsByResource, userId, hideInlineHeader, onPreview, onDownload, onOpenRelated, resetKey }: PaginatedResourcesProps) => {
  const { page, setPage, totalPages, pageItems, total } = usePagination(resources, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey,
  });
  return (
    <div className="space-y-4">
      <div className={`flex items-center justify-between gap-2 flex-wrap ${hideInlineHeader ? 'lg:hidden' : ''}`}>
        <div className="flex items-center gap-2">
          <h3 className="text-base font-medium text-foreground">
            {resources.length} resource{resources.length !== 1 ? 's' : ''} found
          </h3>
        </div>
      </div>

      <div className="card-grid-stable grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-5 px-3 sm:px-4 lg:px-0">
        {pageItems.map((resource) => {
          const uploaderId = resource.uploader_id || resource.uploaded_by_user_id;
          const uploaderProfile = uploaderId ? uploaderProfiles[uploaderId] : undefined;
          return (
            <div key={resource.id}>
              <ResourceCard
                resource={resource}
                uploaderProfile={uploaderProfile}
                currentUserId={userId}
                relatedResources={relatedByResource[resource.id] || []}
                attachmentCount={(attachmentsByResource[resource.id] || []).length}
                onOpenRelated={onOpenRelated}
                onPreview={() => onPreview(resource)}
                onDownload={() => onDownload(resource)}
              />
            </div>
          );
        })}
      </div>

      <PaginationControls
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        totalItems={total}
        pageSize={PUBLIC_PAGE_SIZE}
      />
    </div>
  );
};
  const { page, setPage, totalPages, pageItems, total } = usePagination(resources, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey,
  });
  return (
    <div className="space-y-4">
      <div className={`flex items-center justify-between gap-2 flex-wrap ${hideInlineHeader ? 'lg:hidden' : ''}`}>
        <div className="flex items-center gap-2">
          <h3 className="text-base font-medium text-foreground">
            {resources.length} resource{resources.length !== 1 ? 's' : ''} found
          </h3>
        </div>
      </div>

      <div className="card-grid-stable grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-5 px-3 sm:px-4 lg:px-0">
        {pageItems.map((resource) => {
          const uploaderId = resource.uploader_id || resource.uploaded_by_user_id;
          const uploaderProfile = uploaderId ? uploaderProfiles[uploaderId] : undefined;
          return (
            <div key={resource.id}>
              <ResourceCard
                resource={resource}
                uploaderProfile={uploaderProfile}
                currentUserId={userId}
                onPreview={() => onPreview(resource)}
                onDownload={() => onDownload(resource)}
              />
            </div>
          );
        })}
      </div>

      <PaginationControls
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        totalItems={total}
        pageSize={PUBLIC_PAGE_SIZE}
      />
    </div>
  );
};

export default ResourceList;