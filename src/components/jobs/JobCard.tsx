import { useLayoutEffect, useRef, useState } from "react";

/** Shows at most two lines; if longer, ends with "... More" on the second line. */
function TwoLineDescription({ text, onMore }: { text: string; onMore: () => void }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [count, setCount] = useState(text.length);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const probe = el.cloneNode(true) as HTMLParagraphElement;
      probe.style.cssText = `position:absolute;visibility:hidden;left:-9999px;top:0;width:${el.clientWidth}px`;
      document.body.appendChild(probe);
      const lh = parseFloat(getComputedStyle(probe).lineHeight) || 20;
      const max = lh * 2 + 1;
      const textNode = probe.querySelector("[data-desc]") as HTMLSpanElement;
      const more = probe.querySelector("[data-more]") as HTMLElement;
      more.style.display = "none";
      textNode.textContent = text;
      if (probe.scrollHeight <= max) { probe.remove(); setCount(text.length); return; }
      more.style.display = "";
      let lo = 0, hi = text.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        textNode.textContent = text.slice(0, mid).trimEnd() + "...";
        if (probe.scrollHeight <= max) lo = mid; else hi = mid - 1;
      }
      probe.remove();
      const sp = text.lastIndexOf(" ", lo);
      setCount(sp > lo * 0.6 ? sp : lo);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  const truncated = count < text.length;
  return (
    <p ref={ref} className="break-words text-[13px] leading-snug text-foreground/90 sm:text-sm">
      <span data-desc>{truncated ? text.slice(0, count).trimEnd() + "..." : text}</span>
      <span data-more style={truncated ? undefined : { display: "none" }}>
        {"\u00A0"}
        <button
          type="button"
          className="font-semibold text-primary underline underline-offset-2"
          onClick={(e) => { e.stopPropagation(); onMore(); }}
        >
          More
        </button>
      </span>
    </p>
  );
}
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  Forward as Share2,
  Link2,
  Flag,
  Building2,
  Pencil,
  Trash2,
  Send,
  Briefcase,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
const jobTypeLabel = (t: string) => ({ full_time: "Full-Time", part_time: "Part-Time", remote: "Remote", contract: "Contract" } as Record<string,string>)[t] || t;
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
import { isJobClosed } from "@/lib/job-rules";
import JobApplyAction from "./JobApplyAction";

interface JobCardProps {
  job: any;
  isSaved: boolean;
  onSave: (jobId: string) => void;
  onView: (job: any) => void;
  onApply: (job: any) => void;
  onContact: (job: any) => void;
  currentUserId?: string | null;
  hasApplied?: boolean;
  checkingApplication?: boolean;
  onDeleted?: () => void;
}

const JobCard = ({
  job,
  isSaved,
  onSave,
  onView,
  onApply,
  onContact,
  currentUserId,
  hasApplied = false,
  checkingApplication = false,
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
  const isClosed = isJobClosed(job.application_deadline);

  const employerName =
    job.profiles?.school_or_workplace ||
    [job.profiles?.first_name, job.profiles?.last_name].filter(Boolean).join(" ") ||
    "Employer";
  const employerInitial = employerName.charAt(0).toUpperCase();
  // The share link is the crawler-facing preview URL: recipients get a rich
  // card with the job thumbnail, and humans are redirected to the job details.
  const baseMeta = buildShareMetadata("job", job);

  const handleCopyLink = async () => {
    const ok = await copyShareLink(baseMeta);
    if (ok) toast.success("Job link copied");
    else toast.error("Could not copy the link");
  };

  const handleShareJob = async () => {
    const summary = (job.job_description || "").replace(/\s+/g, " ").trim();
    const text = [
      `💼 ${job.job_title || "Job opportunity"}`,
      job.location ? `📍 ${job.location}` : null,
      job.application_deadline ? `📅 Deadline: ${format(new Date(job.application_deadline), "MMM d, yyyy")}` : null,
      summary ? `\n${summary.length > 140 ? summary.slice(0, 139).trimEnd() + "…" : summary}` : null,
      `\nView & apply on SOMA KONNECT:`,
    ].filter(Boolean).join("\n");

    // Attach the job thumbnail when the device supports sharing files, so the
    // shared card carries the image as well as the link.
    let thumbFile: File | undefined;
    if (job.thumbnail_url && typeof navigator !== "undefined" && navigator.share) {
      try {
        const res = await fetch(job.thumbnail_url, { mode: "cors" });
        if (res.ok) {
          const blob = await res.blob();
          const type = blob.type.startsWith("image/") ? blob.type : "image/jpeg";
          const ext = type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
          thumbFile = new File([blob], `soma-job-${job.id}.${ext}`, { type });
          if (!(navigator as any).canShare?.({ files: [thumbFile] })) thumbFile = undefined;
        }
      } catch {
        /* thumbnail is optional — the link still shares without it */
      }
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: job.job_title,
          text,
          url: baseMeta.url,
          ...(thumbFile ? { files: [thumbFile] } : {}),
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    setShareOpen(true);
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

  const openEmployerProfile = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (job.user_id) navigate(`/profile/${job.user_id}`);
  };

  const thumbnailFallback = (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-secondary/10 to-accent/10">
      <Briefcase className="h-8 w-8 text-primary/40" />
    </div>
  );

  return (
    <>
      <Card className="flex h-full flex-col rounded-2xl border border-border/60 bg-card p-3 shadow-[0_4px_20px_-8px_hsl(var(--primary)/0.2)] transition-shadow hover:shadow-[0_12px_30px_-12px_hsl(var(--primary)/0.3)] sm:p-4">
        <div className="flex flex-1 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => onView(job)}
            aria-label={`View ${job.job_title}`}
            className="relative w-[38%] shrink-0 self-start overflow-hidden rounded-xl aspect-[5/6]"
          >
            {job.thumbnail_url ? (
              <OptimizedImage src={job.thumbnail_url} alt={job.job_title} className="absolute inset-0 h-full w-full object-cover" fallback={thumbnailFallback} />
            ) : (
              thumbnailFallback
            )}
          </button>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {job.job_type && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground sm:text-[11px]">{jobTypeLabel(job.job_type)}</span>
                )}
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-[11px] ${isClosed ? "bg-destructive/15 text-destructive" : "bg-emerald-100 text-emerald-800"}`}>
                  {isClosed ? "Closed" : "Active"}
                </span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" aria-label="More job actions" className="h-7 shrink-0 rounded-full bg-muted/50 px-2.5" onClick={(e) => e.stopPropagation()}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                    <button type="button" onClick={openEmployerProfile} className="flex w-full items-center gap-2 rounded-md p-2 text-left hover:bg-muted">
                      <Avatar className="h-9 w-9 shrink-0 border border-border/60">
                        {job.profiles?.avatar_url && <AvatarImage src={job.profiles.avatar_url} alt={employerName} />}
                        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{employerInitial}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1">
                          <span className="truncate text-sm font-semibold">{employerName}</span>
                          <VerifiedBadge isVerified={job.profiles?.is_verified} className="h-4 w-4 shrink-0" />
                        </span>
                        <span className="block text-[11px] text-muted-foreground">Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                    <DropdownMenuSeparator />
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
                    <DropdownMenuItem onClick={handleShareJob}>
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
            <h3 className="line-clamp-2 text-sm font-extrabold leading-snug text-foreground sm:text-lg" title={job.job_title}>{job.job_title}</h3>
            {job.location && (
              <div className="flex items-center gap-1.5 text-xs text-foreground/80 sm:text-sm">
                <Building2 className="h-4 w-4 shrink-0 text-primary/80" />
                <span className="truncate">{job.location}</span>
              </div>
            )}
            {job.application_deadline && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-red-600 sm:text-sm">
                <CalendarDays className="h-4 w-4 shrink-0" />
                <span className="truncate">{isClosed ? "Application Closed" : `Deadline: ${format(new Date(job.application_deadline), "MMM d, yyyy")}`}</span>
              </div>
            )}
            {job.job_description && (
              <TwoLineDescription text={job.job_description} onMore={() => onView(job)} />
            )}
            <span className="mt-auto flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-foreground">
              <Users className="h-4 w-4 shrink-0 text-primary" />
              {applicantCount} {applicantCount === 1 ? "Applicant" : "Applicants"}
            </span>
          </div>
        </div>
        <div className={`mt-3 grid ${isOwner ? "grid-cols-2" : "grid-cols-3"} gap-2 border-t border-border/70 pt-3`}>
          <Button size="sm" className="h-9 rounded-lg px-2 text-xs sm:text-sm" onClick={(e) => { e.stopPropagation(); handleShareJob(); }}>
            <Share2 className="mr-1.5 h-4 w-4" />Share
          </Button>
          <Button size="sm" variant="outline" className="h-9 rounded-lg px-2 text-xs sm:text-sm" onClick={(e) => { e.stopPropagation(); onSave(job.id); }}>
            {isSaved ? <BookmarkCheck className="mr-1.5 h-4 w-4 text-primary" /> : <Bookmark className="mr-1.5 h-4 w-4" />}
            {isSaved ? "Saved" : "Save"}
          </Button>
          <JobApplyAction posterId={job.user_id} userId={currentUserId ?? null} hasApplied={hasApplied} checking={checkingApplication} closed={isClosed} onApply={() => onApply(job)} className="h-9 rounded-lg border-primary px-2 text-xs text-primary hover:text-primary sm:text-sm" />
        </div>
      </Card>

      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} meta={baseMeta} row={job} />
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
