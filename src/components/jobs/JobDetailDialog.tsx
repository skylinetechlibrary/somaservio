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
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg mx-auto max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg pr-8 leading-tight">{job.job_title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-muted-foreground">
              {job.profiles?.first_name} {job.profiles?.last_name}
              {job.profiles?.school_or_workplace && ` • ${job.profiles.school_or_workplace}`}
            </p>
            
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {job.job_categories && <Badge variant="secondary" className="text-xs">{job.job_categories.name}</Badge>}
              {job.job_type && <Badge variant="outline" className="text-xs">{getJobTypeLabel(job.job_type)}</Badge>}
              {job.subject && <Badge variant="outline" className="text-xs">{job.subject}</Badge>}
              {job.class_level && <Badge variant="outline" className="text-xs">{job.class_level}</Badge>}
            </div>
            
            <div className="space-y-1.5 text-xs sm:text-sm">
              {job.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="break-words">{job.location}</span>
                </div>
              )}
              {(job.salary_min || job.salary_max) && (
                <div className="flex items-center gap-2">
                  <DollarSign className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span>UGX {job.salary_min?.toLocaleString() || "0"} - {job.salary_max?.toLocaleString() || "0"}/=</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
              </div>
            </div>
            
            <div>
              <h4 className="font-medium text-xs sm:text-sm mb-1">Description</h4>
              <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line break-words">{job.job_description}</p>
            </div>
            
            {job.requirements && (
              <div>
                <h4 className="font-medium text-xs sm:text-sm mb-1">Requirements</h4>
                <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line break-words">{job.requirements}</p>
              </div>
            )}
            
            {job.responsibilities && (
              <div>
                <h4 className="font-medium text-xs sm:text-sm mb-1">Responsibilities</h4>
                <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line break-words">{job.responsibilities}</p>
              </div>
            )}
            
            {showApplyForm && (
              <div className="space-y-3 border-t pt-4">
                <Label htmlFor="cover-letter" className="text-xs sm:text-sm">Cover Letter (Optional)</Label>
                <Textarea 
                  id="cover-letter" 
                  placeholder="Introduce yourself..." 
                  value={coverLetter} 
                  onChange={(e) => setCoverLetter(e.target.value)} 
                  rows={4} 
                  className="text-sm"
                />
              </div>
            )}
            
            <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t">
              {!showApplyForm ? (
                <>
                  <Button className="w-full sm:flex-1 h-10" onClick={() => setShowApplyForm(true)}>
                    <Send className="h-4 w-4 mr-2" />Apply Now
                  </Button>
                  <Button variant="outline" className="w-full sm:w-auto h-10" onClick={() => setContactModalOpen(true)}>
                    <Phone className="h-4 w-4 mr-2" />Contact
                  </Button>
                </>
              ) : (
                <>
                  <Button className="w-full sm:flex-1 h-10" onClick={handleApply} disabled={applying}>
                    {applying ? "Submitting..." : "Submit Application"}
                  </Button>
                  <Button variant="outline" className="w-full sm:w-auto h-10" onClick={() => setShowApplyForm(false)}>
                    Cancel
                  </Button>
                </>
              )}
            </div>
            
            {!showApplyForm && (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" className="h-9 text-xs" onClick={handleSave}>
                  {isSaved ? <BookmarkCheck className="h-3.5 w-3.5 mr-1 text-primary" /> : <Bookmark className="h-3.5 w-3.5 mr-1" />}
                  {isSaved ? "Saved" : "Save Job"}
                </Button>
                <Button variant="outline" size="sm" className="h-9 text-xs" onClick={handleShare}>
                  <Share2 className="h-3.5 w-3.5 mr-1" />Share
                </Button>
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