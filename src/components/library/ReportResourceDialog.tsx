import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { buildResourceReport } from "@/lib/portal-resource-menu";

interface Props {
  resource: { id: string; title: string; uploader_id?: string | null };
  open: boolean;
  onClose: () => void;
}

/** Sends a resource report to the shared content feedback records. */
const ReportResourceDialog = ({ resource, open, onClose }: Props) => {
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error("Please log in to report a resource"); return; }
    if (!reason.trim()) { toast.error("Please describe the problem"); return; }
    setSending(true);
    const { error } = await supabase.from("content_feedback").insert(buildResourceReport(resource, session.user.id, reason));
    setSending(false);
    if (error?.code === "23505") { toast.info("You have already reported this resource."); onClose(); return; }
    if (error) { toast.error("Could not send the report. Please try again."); return; }
    toast.success("Report sent. Our team will review this resource.");
    setReason("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="mx-auto w-[calc(100%-2rem)] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg">Report Resource</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground sm:text-sm">
            Tell us what is wrong with “{resource.title}”. Reports are reviewed by the SOMA KONNECT team.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="resource-report-reason" className="text-xs">Reason</Label>
            <Textarea
              id="resource-report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., wrong file, copyrighted, inappropriate content..."
              rows={4}
              maxLength={1000}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button size="sm" variant="destructive" onClick={submit} disabled={sending}>
              {sending ? "Sending..." : "Send Report"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReportResourceDialog;
