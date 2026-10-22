import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { buildJobReport } from "@/lib/job-rules";

interface ReportJobDialogProps {
  job: any;
  isOpen: boolean;
  onClose: () => void;
}

const ReportJobDialog = ({ job, isOpen, onClose }: ReportJobDialogProps) => {
  const navigate = useNavigate();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Please login to report a job");
      navigate("/auth");
      return;
    }
    if (!reason.trim()) {
      toast.error("Please describe the problem");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("content_feedback").insert(
      buildJobReport(job, session.user.id, reason)
    );
    setSubmitting(false);
    if (error?.code === "23505") {
      toast.info("You have already reported this job.");
      onClose();
      return;
    }
    if (error) {
      toast.error("Could not send the report. Please try again.");
      return;
    }
    toast.success("Report sent. Our team will review this job.");
    setReason("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-auto">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg">Report Job</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs sm:text-sm text-muted-foreground">
            Tell us what is wrong with “{job.job_title}”. Reports are reviewed by the SOMA KONNECT team.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="report-reason" className="text-xs">Reason</Label>
            <Textarea
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., misleading information, inappropriate content, scam..."
              rows={4}
              maxLength={1000}
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button size="sm" variant="destructive" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Sending..." : "Send Report"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReportJobDialog;
