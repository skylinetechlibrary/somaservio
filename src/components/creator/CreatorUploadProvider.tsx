import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";

const StudioVideoUpload = lazy(() => import("@/pages/studio/StudioVideoUpload"));
const UploadForm = lazy(() => import("@/components/library/UploadForm"));
const CourseBuilder = lazy(() => import("@/components/courses/CourseBuilder"));
const GoLive = lazy(() => import("@/pages/GoLive"));

export type CreatorUploadKind = "video" | "resource" | "course" | "live";

interface Ctx {
  open: (kind: CreatorUploadKind) => void;
}

const CreatorUploadCtx = createContext<Ctx | null>(null);

/** Returns the in-portal upload opener, or null outside a portal that hosts one. */
export const useCreatorUpload = () => useContext(CreatorUploadCtx);

const Loading = () => (
  <div className="flex items-center justify-center p-10 text-muted-foreground">
    <Loader2 className="h-5 w-5 animate-spin" />
  </div>
);

interface ProviderProps {
  children: ReactNode;
  /** School new uploads/courses/live lessons are made for (teacher workspace). */
  schoolId?: string | null;
  /** Where the live host studio opens; required to enable the "live" kind. */
  liveHostPath?: (sessionId: string) => string;
  /** Extra query keys to refresh after an upload closes. */
  refreshKeys?: string[];
}

/**
 * Hosts the existing upload forms (video wizard, library resource form, course
 * builder, Go Live form) as in-page dialogs so creators and teachers never
 * leave their portal to upload.
 */
export function CreatorUploadProvider({ children, schoolId, liveHostPath, refreshKeys = [] }: ProviderProps) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<CreatorUploadKind | null>(null);
  const { requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();
  const refreshKeyList = refreshKeys.join("|");

  const refresh = useCallback(() => {
    for (const key of [
      "creator-overview", "creator-engagement", "studio-resources-list", "studio-videos-list",
      "studio-videos", "courses", ...refreshKeyList.split("|").filter(Boolean),
    ]) void qc.invalidateQueries({ queryKey: [key] });
  }, [qc, refreshKeyList]);

  const close = useCallback(() => { setKind(null); refresh(); }, [refresh]);

  const open = useCallback((next: CreatorUploadKind) => {
    if (next === "live" && !liveHostPath) return;
    if (next !== "course" && next !== "live" && !requireApproval()) return;
    setKind(next);
  }, [requireApproval, liveHostPath]);

  const value = useMemo(() => ({ open }), [open]);
  const school = schoolId === undefined ? undefined : schoolId;

  return (
    <CreatorUploadCtx.Provider value={value}>
      {children}
      {approvalDialog}

      <Dialog open={kind === "video"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-6xl overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="sr-only">
            <DialogTitle>Upload video</DialogTitle>
            <DialogDescription>Upload a new video to your channel.</DialogDescription>
          </DialogHeader>
          {kind === "video" && (
            <Suspense fallback={<Loading />}>
              <StudioVideoUpload onDone={close} defaultSchoolId={school} />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={kind === "resource"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-3xl overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Upload resource</DialogTitle>
            <DialogDescription>Add a document to the library.</DialogDescription>
          </DialogHeader>
          {kind === "resource" && (
            <Suspense fallback={<Loading />}>
              <UploadForm onClose={close} onSaved={refresh} defaultSchoolId={school ?? null} />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={kind === "live"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto p-3 sm:p-4">
          <DialogHeader className="sr-only">
            <DialogTitle>Go live</DialogTitle>
            <DialogDescription>Start a live lesson.</DialogDescription>
          </DialogHeader>
          {kind === "live" && liveHostPath && (
            <Suspense fallback={<Loading />}>
              <GoLive embedded onDone={close} schoolId={school ?? null} hostPath={liveHostPath} />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>

      {kind === "course" && (
        <Suspense fallback={null}>
          <CourseBuilder open onOpenChange={(o) => { if (!o) close(); }} course={null} defaultSchoolId={school ?? null} />
        </Suspense>
      )}
    </CreatorUploadCtx.Provider>
  );
}
