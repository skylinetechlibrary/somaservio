import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";

const StudioVideoUpload = lazy(() => import("@/pages/studio/StudioVideoUpload"));
const UploadForm = lazy(() => import("@/components/library/UploadForm"));
const CourseBuilder = lazy(() => import("@/components/courses/CourseBuilder"));

export type CreatorUploadKind = "video" | "resource" | "course";

interface Ctx {
  open: (kind: CreatorUploadKind) => void;
}

const CreatorUploadCtx = createContext<Ctx | null>(null);

/** Returns the in-portal upload opener, or null outside the creator portal. */
export const useCreatorUpload = () => useContext(CreatorUploadCtx);

const Loading = () => (
  <div className="flex items-center justify-center p-10 text-muted-foreground">
    <Loader2 className="h-5 w-5 animate-spin" />
  </div>
);

/**
 * Hosts the existing upload forms (video wizard, library resource form, course
 * builder) as in-page dialogs so creators never leave the portal to upload.
 */
export function CreatorUploadProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<CreatorUploadKind | null>(null);
  const { requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();

  const refresh = useCallback(() => {
    for (const key of [
      "creator-overview", "creator-engagement", "studio-resources-list", "studio-videos-list",
      "studio-videos", "courses",
    ]) void qc.invalidateQueries({ queryKey: [key] });
  }, [qc]);

  const close = useCallback(() => { setKind(null); refresh(); }, [refresh]);

  const open = useCallback((next: CreatorUploadKind) => {
    if (next !== "course" && !requireApproval()) return;
    setKind(next);
  }, [requireApproval]);

  const value = useMemo(() => ({ open }), [open]);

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
          {kind === "video" && <Suspense fallback={<Loading />}><StudioVideoUpload onDone={close} /></Suspense>}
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
              <UploadForm onClose={close} onSaved={refresh} />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>

      {kind === "course" && (
        <Suspense fallback={null}>
          <CourseBuilder open onOpenChange={(o) => { if (!o) close(); }} course={null} defaultSchoolId={null} />
        </Suspense>
      )}
    </CreatorUploadCtx.Provider>
  );
}
