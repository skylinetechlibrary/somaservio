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
  Share2,
  Link2,
  Flag,
  Building2,
  Pencil,
  Trash2,
  Send,
  Briefcase,
  ChevronRight,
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
import { isJobClosed } from "@/lib/job-rules";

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
      `🏢 ${employerName}`,
      job.location ? `📍 ${job.location}` : null,
      summary ? `\n${summary.length > 280 ? summary.slice(0, 279).trimEnd() + "…" : summary}` : null,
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
      <Card className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_2px_10px_-3px_hsl(var(--foreground)/0.1)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-14px_hsl(var(--primary)/0.2)] hover:border-primary/30">
        {/* Decorative corner wave */}
        <svg
          className="pointer-events-none absolute -right-8 bottom-16 h-28 w-56 text-primary/[0.07]"
          viewBox="0 0 200 100"
          fill="none"
          aria-hidden="true"
        >
          <path d="M0 100 C55 30 135 5 200 55 L200 100 Z" fill="currentColor" />
        </svg>

        <div className="relative flex flex-1 flex-col gap-2 p-2.5 sm:p-3">
          {/* Header: poster image + title + location + menu */}
          <div className="flex items-stretch gap-3">
            <button
              type="button"
              onClick={openEmployerProfile}
              aria-label={`View ${employerName} profile`}
              className="relative block w-16 shrink-0 self-stretch overflow-hidden transition-transform active:scale-[0.98] sm:w-20"
            >
              {job.thumbnail_url ? (
                <OptimizedImage
                  src={job.thumbnail_url}
                  alt={job.job_title}
                  className="absolute inset-0 h-full w-full object-cover"
                  fallback={thumbnailFallback}
                />
              ) : (
                thumbnailFallback
              )}
            </button>

            <div className="flex min-w-0 flex-1 flex-col justify-center py-0.5">
              <div className="flex items-start justify-between gap-2">
                <h3
                  className="line-clamp-2 text-sm font-bold leading-snug sm:text-base"
                  title={job.job_title}
                >
                  {job.job_title}
                </h3>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label="More job actions"
                      className="h-9 shrink-0 rounded-full px-3"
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

              {job.location && (
                <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span className="truncate">{job.location}</span>
                </div>
              )}
            </div>
          </div>

          {/* Description with More/Less toggle */}
          {job.job_description && (
            <TwoLineDescription text={job.job_description} onMore={() => onView(job)} />
          )}

          {/* Meta chips row */}
          <div className="flex flex-nowrap items-center gap-x-2 overflow-hidden sm:gap-x-3">
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1 text-xs text-foreground">
              <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
              {applicantCount} {applicantCount === 1 ? "applicant" : "applicants"}
            </span>
            <span className="h-5 w-px shrink-0 bg-border" aria-hidden="true" />
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1 text-xs text-foreground">
              <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
              {formatDistanceToNow(new Date(job.created_at))}
            </span>
            {job.application_deadline && !isClosed && (
              <DeadlineCountdown deadline={job.application_deadline} green className="shrink-0" />
            )}
            {isClosed && (
              <span className="shrink-0 truncate text-xs font-semibold text-red-600">
                Application Closed
              </span>
            )}
          </div>

          {/* Actions: Apply Now + employer pill */}
          <div className="mt-auto flex items-center gap-2 border-t border-border/70 pt-2">
            <Button
              size="lg"
              disabled={isClosed}
              onClick={(e) => {
                e.stopPropagation();
                onApply(job);
              }}
              className="h-9 min-w-[96px] flex-1 whitespace-nowrap rounded-full bg-gradient-to-r from-primary to-secondary text-xs font-semibold shadow-md transition-transform active:scale-[0.98] sm:text-sm"
            >
              <Send className="mr-2 h-4 w-4" />
              {isClosed ? "Closed" : "Apply Now"}
            </Button>

            <span className="h-9 w-px shrink-0 bg-border" aria-hidden="true" />

            <button
              type="button"
              onClick={openEmployerProfile}
              aria-label={`View ${employerName} profile`}
              className="flex min-w-0 shrink items-center gap-1.5 rounded-full bg-muted/60 py-1 pl-1.5 pr-2 text-left transition-colors hover:bg-muted active:scale-[0.98] sm:w-[180px] sm:shrink-0"
            >
              <Avatar className="hidden h-8 w-8 shrink-0 border border-border/60 sm:flex">
                {job.profiles?.avatar_url && (
                  <AvatarImage src={job.profiles.avatar_url} alt={employerName} />
                )}
                <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                  {employerInitial}
                </AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 flex-1 items-center gap-1">
                <span className="truncate text-xs font-semibold leading-tight sm:text-sm">
                  By {employerName}
                </span>
                <VerifiedBadge
                  isVerified={job.profiles?.is_verified}
                  className="h-4 w-4 shrink-0"
                />
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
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
