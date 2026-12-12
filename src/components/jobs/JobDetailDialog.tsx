import { useEffect, useState } from "react";
import { setRedirectAfterLogin } from "@/hooks/useRoutepersistence";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, DollarSign, Clock, Bookmark, BookmarkCheck, Forward as Share2, Phone, Send, Lock, CalendarDays, Briefcase } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import ContactModal from "./ContactModal";
import JobApplicationDialog from "./JobApplicationDialog";
import ShareButton from "@/components/share/ShareButton";
import OptimizedImage from "@/components/OptimizedImage";
import { isJobClosed } from "@/lib/job-rules";
import { useJobApplications } from "@/hooks/useJobApplications";
import JobApplyAction from "./JobApplyAction";

interface JobDetailDialogProps {
  job: any;
  isOpen: boolean;
  onClose: () => void;
  onApply?: () => void;
}

const JobDetailDialog = ({ job, isOpen, onClose, onApply }: JobDetailDialogProps) => {
  const navigate = useNavigate();
  const { userId, appliedJobIds, checking, refresh: refreshApplications } = useJobApplications();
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
    if (job.user_id === session.user.id) return;

    const { data: existing, error } = await supabase
      .from("job_applications")
      .select("id")
      .eq("job_id", job.id)
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error) {
      toast.error("Could not check your applications. Please try again.");
      return;
    }
    
    if (existing) { 
      refreshApplications();
      navigate("/my-applications");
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
        <DialogContent className="w-[calc(100%-2rem)] max-w-2xl mx-auto max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="sr-only">
            <DialogTitle>{job.job_title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-[45%]">
                {job.thumbnail_url ? (
                  <OptimizedImage src={job.thumbnail_url} alt={job.job_title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 to-secondary/10">
                    <Briefcase className="h-10 w-10 text-primary/40" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {job.job_type && (
                    <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      {getJobTypeLabel(job.job_type)}
                    </span>
                  )}
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${isClosed ? "bg-destructive/15 text-destructive" : "bg-emerald-100 text-emerald-800"}`}>
                    {isClosed ? "Closed" : "Active"}
                  </span>
                  {job.job_categories && <Badge variant="secondary" className="text-[11px]">{job.job_categories.name}</Badge>}
                  {job.subject && <Badge variant="outline" className="text-[11px]">{job.subject}</Badge>}
                  {job.class_level && <Badge variant="outline" className="text-[11px]">{job.class_level}</Badge>}
                </div>
                <h2 className="text-lg font-bold leading-tight text-foreground sm:text-2xl">{job.job_title}</h2>
                <div className="space-y-1.5 text-xs sm:text-sm">
                  {job.location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="break-words">{job.location}</span>
                    </div>
                  )}
                  {job.application_deadline && (
                    <div className="flex items-center gap-2 font-semibold text-red-600">
                      <CalendarDays className="h-4 w-4 shrink-0" />
                      <span>Deadline: {format(new Date(job.application_deadline), "MMM d, yyyy")}</span>
                    </div>
                  )}
                  {signedIn && (job.salary_min || job.salary_max) && (
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span>UGX {job.salary_min?.toLocaleString() || "0"} - {job.salary_max?.toLocaleString() || "0"}/=</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-1 text-sm font-semibold text-primary">Job Description</h4>
              <p className={`text-xs sm:text-sm text-foreground/85 whitespace-pre-line break-words ${signedIn === false ? "line-clamp-3" : ""}`}>{job.job_description}</p>
            </div>

            {signedIn !== false && job.requirements && (
              <div>
                <h4 className="font-semibold text-sm mb-1 text-primary">Requirements</h4>
                <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line break-words">{job.requirements}</p>
              </div>
            )}

            {signedIn !== false && job.responsibilities && (
              <div>
                <h4 className="font-semibold text-sm mb-1 text-primary">Responsibilities</h4>
                <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line break-words">{job.responsibilities}</p>
              </div>
            )}

            {signedIn === false && (
              <div className="space-y-3 rounded-xl bg-primary/5 p-4 text-center">
                <p className="flex items-center justify-center gap-2 text-xs font-medium text-foreground sm:text-sm">
                  <Lock className="h-4 w-4 shrink-0 text-primary" />
                  Please log in or register to view full job details and apply.
                </p>
                <div className="mx-auto flex max-w-sm gap-2">
                  <Button className="flex-1" onClick={() => goToAuth("login")}>Login</Button>
                  <Button variant="outline" className="flex-1 border-primary text-primary" onClick={() => goToAuth("signup")}>Register</Button>
                </div>
              </div>
            )}
            {signedIn !== false && (<>

            <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t">
              <JobApplyAction posterId={job.user_id} userId={userId} hasApplied={appliedJobIds.has(job.id)} checking={checking} closed={isClosed} onApply={handleApplyClick} variant="default" className="w-full sm:flex-1 h-10" />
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
            </>)}
          </div>
        </DialogContent>
      </Dialog>
      <ContactModal isOpen={contactModalOpen} onClose={() => setContactModalOpen(false)} job={job} />
      <JobApplicationDialog 
        job={job} 
        isOpen={applicationDialogOpen} 
        onClose={() => setApplicationDialogOpen(false)}
        onSuccess={() => {
          refreshApplications();
          onApply?.();
          onClose();
        }}
      />
    </>
  );
};

export default JobDetailDialog;