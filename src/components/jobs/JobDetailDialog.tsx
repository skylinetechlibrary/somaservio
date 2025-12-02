import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MapPin, DollarSign, Clock, Bookmark, BookmarkCheck, Share2, Phone, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import ContactModal from "./ContactModal";

interface JobDetailDialogProps {
  job: any;
  isOpen: boolean;
  onClose: () => void;
  onApply?: () => void;
}

const JobDetailDialog = ({ job, isOpen, onClose, onApply }: JobDetailDialogProps) => {
  const navigate = useNavigate();
  const [applying, setApplying] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [coverLetter, setCoverLetter] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);

  const getJobTypeLabel = (type: string) => {
    const labels: Record<string, string> = { full_time: "Full-time", part_time: "Part-time", remote: "Remote", contract: "Contract" };
    return labels[type] || type;
  };

  const handleApply = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error("Please login to apply"); navigate("/auth"); return; }

    const { data: existing } = await supabase.from("job_applications").select("id").eq("job_id", job.id).eq("user_id", session.user.id).maybeSingle();
    if (existing) { toast.error("You have already applied to this job"); return; }

    setApplying(true);
    try {
      const { error } = await supabase.from("job_applications").insert({ job_id: job.id, user_id: session.user.id, cover_letter: coverLetter || null, status: "applied" });
      if (error) throw error;
      toast.success("Application submitted successfully!");
      setShowApplyForm(false);
      setCoverLetter("");
      onApply?.();
      onClose();
    } catch (error: any) { toast.error(error.message || "Failed to submit application"); }
    finally { setApplying(false); }
  };

  const handleSave = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error("Please login to save jobs"); navigate("/auth"); return; }
    if (isSaved) {
      await supabase.from("saved_jobs").delete().eq("job_id", job.id).eq("user_id", session.user.id);
      setIsSaved(false);
      toast.success("Job removed from saved");
    } else {
      await supabase.from("saved_jobs").insert({ job_id: job.id, user_id: session.user.id });
      setIsSaved(true);
      toast.success("Job saved successfully");
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(`${window.location.origin}/jobs?job=${job.id}`);
    toast.success("Link copied to clipboard!");
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-lg">{job.job_title}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{job.profiles?.first_name} {job.profiles?.last_name}{job.profiles?.school_or_workplace && ` • ${job.profiles.school_or_workplace}`}</p>
            <div className="flex flex-wrap gap-2">
              {job.job_categories && <Badge variant="secondary">{job.job_categories.name}</Badge>}
              {job.job_type && <Badge variant="outline">{getJobTypeLabel(job.job_type)}</Badge>}
              {job.subject && <Badge variant="outline">{job.subject}</Badge>}
              {job.class_level && <Badge variant="outline">{job.class_level}</Badge>}
            </div>
            <div className="space-y-2 text-sm">
              {job.location && <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" />{job.location}</div>}
              {(job.salary_min || job.salary_max) && <div className="flex items-center gap-2"><DollarSign className="h-4 w-4 text-muted-foreground" />UGX {job.salary_min?.toLocaleString() || "0"} - {job.salary_max?.toLocaleString() || "0"}/=</div>}
              <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted-foreground" />Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</div>
            </div>
            <div><h4 className="font-medium text-sm mb-1">Description</h4><p className="text-sm text-muted-foreground whitespace-pre-line">{job.job_description}</p></div>
            {job.requirements && <div><h4 className="font-medium text-sm mb-1">Requirements</h4><p className="text-sm text-muted-foreground whitespace-pre-line">{job.requirements}</p></div>}
            {job.responsibilities && <div><h4 className="font-medium text-sm mb-1">Responsibilities</h4><p className="text-sm text-muted-foreground whitespace-pre-line">{job.responsibilities}</p></div>}
            
            {showApplyForm && (
              <div className="space-y-3 border-t pt-4">
                <Label htmlFor="cover-letter">Cover Letter (Optional)</Label>
                <Textarea id="cover-letter" placeholder="Introduce yourself..." value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} rows={4} />
              </div>
            )}
            
            <div className="flex flex-wrap gap-2 pt-4 border-t">
              {!showApplyForm ? (
                <>
                  <Button className="flex-1" onClick={() => setShowApplyForm(true)}><Send className="h-4 w-4 mr-2" />Apply Now</Button>
                  <Button variant="outline" onClick={() => setContactModalOpen(true)}><Phone className="h-4 w-4 mr-2" />Contact</Button>
                </>
              ) : (
                <>
                  <Button className="flex-1" onClick={handleApply} disabled={applying}>{applying ? "Submitting..." : "Submit Application"}</Button>
                  <Button variant="outline" onClick={() => setShowApplyForm(false)}>Cancel</Button>
                </>
              )}
            </div>
            
            {!showApplyForm && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={handleSave}>
                  {isSaved ? <BookmarkCheck className="h-4 w-4 mr-2 text-primary" /> : <Bookmark className="h-4 w-4 mr-2" />}
                  {isSaved ? "Saved" : "Save Job"}
                </Button>
                <Button variant="outline" size="sm" className="flex-1" onClick={handleShare}><Share2 className="h-4 w-4 mr-2" />Share</Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <ContactModal isOpen={contactModalOpen} onClose={() => setContactModalOpen(false)} job={job} />
    </>
  );
};

export default JobDetailDialog;
