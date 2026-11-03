import { useEffect, useState } from "react";
import { setRedirectAfterLogin } from "@/hooks/useRoutepersistence";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, DollarSign, Clock, Bookmark, BookmarkCheck, Share2, Phone, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import ContactModal from "./ContactModal";
import JobApplicationDialog from "./JobApplicationDialog";
import ShareButton from "@/components/share/ShareButton";
import OptimizedImage from "@/components/OptimizedImage";
import { isJobClosed } from "@/lib/job-rules";

interface JobDetailDialogProps {
  job: any;
  isOpen: boolean;
  onClose: () => void;
  onApply?: () => void;
}

const JobDetailDialog = ({ job, isOpen, onClose, onApply }: JobDetailDialogProps) => {
  const navigate = useNavigate();
  const [isSaved, setIsSaved] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [applicationDialogOpen, setApplicationDialogOpen] = useState(false);

  const isClosed = isJobClosed(job.application_deadline);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  const goToAuth = (tab: "login" | "signup") => {
    setRedirectAfterLogin(`/jobs?job=${job.id}`);
    navigate(tab === "signup" ? "/auth?tab=signup" : "/auth");
  };

  const getJobTypeLabel = (type: string) => {
    const labels: Record<string, string> = { full_time: "Full-time", part_time: "Part-time", remote: "Remote", contract: "Contract" };
    return labels[type] || type;
  };

  const handleApplyClick = async () => {
    if (isJobClosed(job.application_deadline)) {
      toast.error("Applications for this job are closed");
      return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { 
      toast.error("Please login to apply"); 
      goToAuth("login"); 
      return; 
    }

    const { data: existing } = await supabase
      .from("job_applications")
      .select("id")
      .eq("job_id", job.id)
      .eq("user_id", session.user.id)
      .maybeSingle();
    
    if (existing) { 
      toast.error("You have already applied for this job"); 
      return; 
    }

    setApplicationDialogOpen(true);
  };

  const handleSave = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error("Please login to save jobs"); goToAuth("login"); return; }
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

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg mx-auto max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg pr-8 leading-tight">{job.job_title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {job.thumbnail_url && (
              <OptimizedImage
                src={job.thumbnail_url}
                alt={job.job_title}
                className="aspect-video w-full rounded-lg object-cover"
              />
            )}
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
            
            {signedIn === false && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2">
                <p className="text-xs sm:text-sm text-foreground">Register or log in to SOMA KONNECT to apply for this job. You'll come straight back here.</p>
                <div className="flex gap-2">
                  <Button size="sm" className="flex-1" onClick={() => goToAuth("signup")}>Register</Button>
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => goToAuth("login")}>Login</Button>
                </div>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t">
              <Button className="w-full sm:flex-1 h-10" onClick={handleApplyClick} disabled={isClosed}>
                <Send className="h-4 w-4 mr-2" />{isClosed ? "Closed" : "Apply Now"}
              </Button>
              <Button variant="outline" className="w-full sm:w-auto h-10" onClick={() => setContactModalOpen(true)}>
                <Phone className="h-4 w-4 mr-2" />Contact
              </Button>
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" className="h-9 text-xs" onClick={handleSave}>
                {isSaved ? <BookmarkCheck className="h-3.5 w-3.5 mr-1 text-primary" /> : <Bookmark className="h-3.5 w-3.5 mr-1" />}
                {isSaved ? "Saved" : "Save Job"}
              </Button>
              <ShareButton type="job" row={job} variant="outline" size="sm" className="h-9 text-xs w-full" label="Share" />
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <ContactModal isOpen={contactModalOpen} onClose={() => setContactModalOpen(false)} job={job} />
      <JobApplicationDialog 
        job={job} 
        isOpen={applicationDialogOpen} 
        onClose={() => setApplicationDialogOpen(false)}
        onSuccess={() => {
          onApply?.();
          onClose();
        }}
      />
    </>
  );
};

export default JobDetailDialog;