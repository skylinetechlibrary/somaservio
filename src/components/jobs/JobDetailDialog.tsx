import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { MapPin, DollarSign, Clock, Briefcase, Calendar, FileText } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";

interface JobDetailDialogProps {
  job: any;
  isOpen: boolean;
  onClose: () => void;
  onApply: () => void;
}

const JobDetailDialog = ({ job, isOpen, onClose, onApply }: JobDetailDialogProps) => {
  const navigate = useNavigate();
  const [applying, setApplying] = useState(false);
  const [coverLetter, setCoverLetter] = useState("");
  const [showApplyForm, setShowApplyForm] = useState(false);

  const handleApply = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Please login to apply for jobs");
      navigate("/auth");
      return;
    }

    setApplying(true);
    try {
      const { error } = await supabase
        .from("job_applications")
        .insert({
          job_id: job.id,
          user_id: session.user.id,
          cover_letter: coverLetter,
        });

      if (error) {
        if (error.code === "23505") {
          toast.error("You have already applied for this job");
        } else {
          throw error;
        }
      } else {
        toast.success("Application submitted successfully!");
        setCoverLetter("");
        setShowApplyForm(false);
        onApply();
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to apply");
    } finally {
      setApplying(false);
    }
  };

  const getJobTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      full_time: "Full-time",
      part_time: "Part-time",
      remote: "Remote",
      contract: "Contract"
    };
    return labels[type] || type;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{job.job_title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Company Info */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Briefcase className="h-4 w-4" />
            <span>
              {job.profiles?.first_name} {job.profiles?.last_name}
              {job.profiles?.school_or_workplace && ` • ${job.profiles.school_or_workplace}`}
            </span>
          </div>

          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            {job.job_categories && (
              <Badge variant="secondary">{job.job_categories.name}</Badge>
            )}
            {job.job_subcategories && (
              <Badge variant="outline">{job.job_subcategories.name}</Badge>
            )}
            {job.job_type && (
              <Badge variant="outline">{getJobTypeLabel(job.job_type)}</Badge>
            )}
            {job.subject && (
              <Badge variant="outline">{job.subject}</Badge>
            )}
            {job.class_level && (
              <Badge variant="outline">{job.class_level}</Badge>
            )}
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {job.location && (
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span>{job.location}</span>
              </div>
            )}
            {(job.salary_min || job.salary_max) && (
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <span>UGX {job.salary_min?.toLocaleString() || "0"} - {job.salary_max?.toLocaleString() || "0"}/=</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
            </div>
            {job.application_deadline && (
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>Deadline: {new Date(job.application_deadline).toLocaleDateString()}</span>
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <h3 className="font-semibold mb-2 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Job Description
            </h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{job.job_description}</p>
          </div>

          {/* Requirements */}
          {job.requirements && (
            <div>
              <h3 className="font-semibold mb-2">Requirements</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{job.requirements}</p>
            </div>
          )}

          {/* Responsibilities */}
          {job.responsibilities && (
            <div>
              <h3 className="font-semibold mb-2">Responsibilities</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{job.responsibilities}</p>
            </div>
          )}

          {/* Contact */}
          {job.contact && (
            <div>
              <h3 className="font-semibold mb-2">Contact</h3>
              <p className="text-sm text-muted-foreground">{job.contact}</p>
            </div>
          )}

          {/* Apply Section */}
          {!showApplyForm ? (
            <Button onClick={() => setShowApplyForm(true)} className="w-full">
              Apply Now
            </Button>
          ) : (
            <div className="space-y-3 border-t pt-4">
              <div className="space-y-2">
                <Label htmlFor="cover_letter">Cover Letter (Optional)</Label>
                <Textarea
                  id="cover_letter"
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Tell the employer why you're a great fit for this role..."
                  rows={5}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleApply} disabled={applying} className="flex-1">
                  {applying ? "Submitting..." : "Submit Application"}
                </Button>
                <Button variant="outline" onClick={() => setShowApplyForm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default JobDetailDialog;