import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Bookmark,
  BookmarkCheck,
  MapPin,
  Clock,
  Users,
  Eye,
  Phone,
  MoreHorizontal,
  Share2,
  Link2,
  Flag,
  Building2,
  Pencil,
  Trash2,
  Send,
  Briefcase,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import DeadlineCountdown from "./DeadlineCountdown";
import ContactModal from "./ContactModal";
import ReportJobDialog from "./ReportJobDialog";
import PostJobDialog from "./PostJobDialog";
import { deleteFromR2 } from "@/lib/r2";
import ShareDialog from "@/components/share/ShareDialog";
import { buildShareMetadata, copyShareLink } from "@/lib/share/shareContent";
import OptimizedImage from "@/components/OptimizedImage";
import VerifiedBadge from "@/components/VerifiedBadge";

interface JobCardProps {
  job: any;
  isSaved: boolean;
  onSave: (jobId: string) => void;
  onView: (job: any) => void;
  onApply: (job: any) => void;
  onContact: (job: any) => void;
  currentUserId?: string | null;
  onDeleted?: () => void;
}

const JOB_TYPE_LABELS: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  remote: "Remote",
  contract: "Contract",
};

const JobCard = ({
  job,
  isSaved,
  onSave,
  onView,
  onApply,
  onContact,
  currentUserId,
  onDeleted,
}: JobCardProps) => {
  const navigate = useNavigate();
  const [shareOpen, setShareOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const applicantCount = job.applicants_count ?? 0;
  const isOwner = !!currentUserId && job.user_id === currentUserId;
  const isClosed =
    !!job.application_deadline && new Date(job.application_deadline).getTime() < Date.now();

  const employerName =
    job.profiles?.school_or_workplace ||
    [job.profiles?.first_name, job.profiles?.last_name].filter(Boolean).join(" ") ||
    "Employer";
  const employerInitial = employerName.charAt(0).toUpperCase();
  const shareMeta = buildShareMetadata("job", job);

  const handleCopyLink = async () => {
    const ok = await copyShareLink(shareMeta);
    if (ok) toast.success("Job link copied");
    else toast.error("Could not copy the link");
  };

  const handleDelete = async () => {
    setDeleting(true);
    const { error } = await supabase.from("jobs").delete().eq("id", job.id);
    setDeleting(false);
    setDeleteOpen(false);
    if (error) {
      toast.error("Could not delete the job");
      return;
    }
    // Best-effort cleanup of this job's thumbnail. Each thumbnail has a unique
    // per-job path, so it is never shared with other content.
    const thumbPath = job.thumbnail_url?.split("/r2-public/thumbnails/")[1];
    if (thumbPath) {
      deleteFromR2("thumbnails", decodeURIComponent(thumbPath)).catch(() => {});
    }
    toast.success("Job deleted");
    onDeleted?.();
  };

  const thumbnailFallback = (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-secondary/10 to-accent/10">
      <Briefcase className="h-10 w-10 text-primary/40" />
    </div>
  );

  return (
    <>
      <Card className="group flex h-full flex-col overflow-hidden rounded-xl border border-border/60 bg-card shadow-[0_2px_8px_-2px_hsl(var(--foreground)/0.08),0_1px_2px_-1px_hsl(var(--foreground)/0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-12px_hsl(var(--primary)/0.18),0_6px_12px_-4px_hsl(var(--foreground)/0.08)] hover:border-primary/30">
        {/* Thumbnail */}
        <div className="relative aspect-video w-full overflow-hidden bg-muted">
          {job.thumbnail_url ? (
            <OptimizedImage
              src={job.thumbnail_url}
              alt={job.job_title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              fallback={thumbnailFallback}
            />
          ) : (
            thumbnailFallback
          )}
          <Button
            variant="secondary"
            size="sm"
            aria-label={isSaved ? "Remove from saved jobs" : "Save job"}
            className="absolute right-2 top-2 h-8 w-8 rounded-full p-0 shadow-md transition-transform active:scale-90"
            onClick={(e) => {
              e.stopPropagation();
              onSave(job.id);
            }}
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4 text-primary animate-in zoom-in-50" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
          </Button>
        </div>

        <div className="flex flex-1 flex-col gap-2.5 p-3 sm:p-4">
          {/* Employer identity + title */}
          <div className="flex items-start gap-2.5">
            <Avatar className="h-10 w-10 shrink-0 border border-border/60">
              {job.profiles?.avatar_url && (
                <AvatarImage src={job.profiles.avatar_url} alt={employerName} />
              )}
              <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                {employerInitial}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base" title={job.job_title}>
                {job.job_title}
              </h3>
              <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <span className="truncate">{employerName}</span>
                <VerifiedBadge isVerified={job.profiles?.is_verified} className="h-3.5 w-3.5 shrink-0" />
              </div>
              {job.location && (
                <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{job.location}</span>
                </div>
              )}
            </div>
          </div>

          {/* Badges */}
          <div className="flex min-h-6 flex-wrap gap-1.5">
            {job.job_type && (
              <Badge variant="secondary" className="text-xs">
                {JOB_TYPE_LABELS[job.job_type] || job.job_type}
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">
              {job.job_type === "remote" ? "Remote" : "On-site"}
            </Badge>
            {job.job_categories && (
              <Badge variant="outline" className="text-xs">{job.job_categories.name}</Badge>
            )}
            {job.subject && <Badge variant="outline" className="text-xs">{job.subject}</Badge>}
            <Badge
              variant="outline"
              className={
                isClosed
                  ? "border-destructive/40 text-xs text-destructive"
                  : "border-emerald-500/40 text-xs text-emerald-600"
              }
            >
              {isClosed ? "Applications closed" : "Applications open"}
            </Badge>
          </div>

          {/* Description */}
          {job.job_description && (
            <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {job.job_description}
            </p>
          )}

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {(job.salary_min || job.salary_max) && (
              <span className="font-medium text-foreground">
                UGX {job.salary_min?.toLocaleString() || "0"} - {job.salary_max?.toLocaleString() || "0"}/=
              </span>
            )}
            <span className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {applicantCount} {applicantCount === 1 ? "applicant" : "applicants"}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
            </span>
            {job.application_deadline && !isClosed && (
              <DeadlineCountdown deadline={job.application_deadline} />
            )}
          </div>

          {/* Actions */}
          <div className="mt-auto flex items-center gap-1.5 border-t border-border/70 pt-2.5">
            <Button
              size="sm"
              className="h-8 flex-1 text-xs"
              disabled={isClosed}
              onClick={(e) => {
                e.stopPropagation();
                onApply(job);
              }}
            >
              <Send className="mr-1 h-3 w-3" />
              {isClosed ? "Closed" : "Apply Now"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 flex-1 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                onView(job);
              }}
            >
              <Eye className="mr-1 h-3 w-3" />
              View Details
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="More job actions"
                  className="h-8 w-8 shrink-0 p-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => onView(job)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View Job Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onSave(job.id)}>
                  {isSaved ? (
                    <BookmarkCheck className="mr-2 h-4 w-4 text-primary" />
                  ) : (
                    <Bookmark className="mr-2 h-4 w-4" />
                  )}
                  {isSaved ? "Remove from Saved" : "Save Job"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShareOpen(true)}>
                  <Share2 className="mr-2 h-4 w-4" />
                  Share Job
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setContactOpen(true)}>
                  <Phone className="mr-2 h-4 w-4" />
                  Contact Employer
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleCopyLink}>
                  <Link2 className="mr-2 h-4 w-4" />
                  Copy Job Link
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate(`/profile/${job.user_id}`)}>
                  <Building2 className="mr-2 h-4 w-4" />
                  View Employer Profile
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setReportOpen(true)}>
                  <Flag className="mr-2 h-4 w-4" />
                  Report Job
                </DropdownMenuItem>
                {isOwner && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setEditOpen(true)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit Job
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Job
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </Card>

      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} meta={shareMeta} row={job} />
      <ContactModal isOpen={contactOpen} onClose={() => setContactOpen(false)} job={job} />
      <ReportJobDialog job={job} isOpen={reportOpen} onClose={() => setReportOpen(false)} />
      {isOwner && (
        <PostJobDialog
          editJob={job}
          open={editOpen}
          onOpenChange={setEditOpen}
          onJobPosted={() => onDeleted?.()}
        />
      )}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this job?</AlertDialogTitle>
            <AlertDialogDescription>
              “{job.job_title}” will be permanently removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete Job"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default JobCard;
