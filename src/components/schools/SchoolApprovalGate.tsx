import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolOwnerStatus } from "@/hooks/useSchoolOwnerStatus";

interface GateContextValue {
  isBlocked: boolean;
  requireApproval: (action?: () => void) => boolean; // returns true if allowed
  openGate: () => void;
}

const Ctx = createContext<GateContextValue | null>(null);

/**
 * Standalone hook: opens the shared "School Approval Required" dialog when
 * the user tries to trigger an upload before their school is approved.
 * Wrap an action:
 *   const { requireApproval, dialog } = useSchoolApprovalGate();
 *   <Button onClick={() => requireApproval(() => openUpload())}>Upload</Button>
 *   {dialog}
 */
export function useSchoolApprovalGate() {
  const { isBlockedByPendingSchool, pendingSchool } = useSchoolOwnerStatus();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const requireApproval = useCallback((action?: () => void) => {
    if (isBlockedByPendingSchool) {
      setOpen(true);
      return false;
    }
    action?.();
    return true;
  }, [isBlockedByPendingSchool]);

  const dialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 h-12 w-12 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center">School Approval Required</DialogTitle>
          <DialogDescription className="text-center">
            Your school{pendingSchool?.name ? ` "${pendingSchool.name}"` : ""} has not yet been approved by the
            administrator. You will be able to upload and publish resources, videos, exams, jobs, updates, and other
            content after your school has been approved. Please wait for approval.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Close</Button>
          <Button onClick={() => { setOpen(false); navigate("/school-dashboard"); }}>View My School</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { isBlocked: isBlockedByPendingSchool, requireApproval, dialog, openGate: () => setOpen(true) };
}

export function SchoolApprovalGateProvider({ children }: { children: ReactNode }) {
  const { isBlocked, requireApproval, dialog, openGate } = useSchoolApprovalGate();
  const value = useMemo(() => ({ isBlocked, requireApproval, openGate }), [isBlocked, requireApproval, openGate]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {dialog}
    </Ctx.Provider>
  );
}

export function useSchoolApprovalGateContext() {
  return useContext(Ctx);
}
