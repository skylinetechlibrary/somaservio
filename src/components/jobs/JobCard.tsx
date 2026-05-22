import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bookmark, BookmarkCheck, MapPin, DollarSign, Clock, Eye, Phone, Users } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import DeadlineCountdown from "./DeadlineCountdown";
import ShareJobMenu from "./ShareJobMenu";

interface JobCardProps {
  job: any;
  isSaved: boolean;
  onSave: (jobId: string) => void;
  onView: (job: any) => void;
  onApply: (job: any) => void;
  onContact: (job: any) => void;
}

const JobCard = ({
  job,
  isSaved,
  onSave,
  onView,
  onApply,
  onContact,
}: JobCardProps) => {
  const getJobTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      full_time: "Full-time",
      part_time: "Part-time",
      remote: "Remote",
      contract: "Contract",
    };
    return labels[type] || type;
  };

  const applicantCount = job.applicants_count ?? 0;

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-xl border border-border/60 bg-card shadow-[0_2px_8px_-2px_hsl(var(--foreground)/0.08),0_1px_2px_-1px_hsl(var(--foreground)/0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-12px_hsl(var(--primary)/0.18),0_6px_12px_-4px_hsl(var(--foreground)/0.08)] hover:border-primary/30">
      <CardHeader className="p-3 sm:p-4 pb-2 lg:p-5 lg:pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-sm sm:text-base lg:text-lg mb-1 line-clamp-2 leading-snug">
              {job.job_title}
            </CardTitle>
            <CardDescription className="text-xs lg:text-sm line-clamp-1">
              {job.profiles?.first_name} {job.profiles?.last_name}
              {job.profiles?.school_or_workplace && ` • ${job.profiles.school_or_workplace}`}
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 sm:h-8 sm:w-8 p-0 shrink-0 transition-transform active:scale-90"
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
      </CardHeader>
      <CardContent className="flex flex-1 flex-col p-3 sm:p-4 lg:p-5 pt-0 lg:pt-0 space-y-2 sm:space-y-3">
        <div className="flex min-h-6 flex-wrap gap-1.5">
          {job.job_categories && <Badge variant="secondary" className="text-xs">{job.job_categories.name}</Badge>}
          {job.job_type && <Badge variant="outline" className="text-xs">{getJobTypeLabel(job.job_type)}</Badge>}
          {job.subject && <Badge variant="outline" className="text-xs">{job.subject}</Badge>}
        </div>

        {job.job_description && (
          <p className="text-sm leading-relaxed text-muted-foreground line-clamp-3">
            {job.job_description}
          </p>
        )}

        <div className="grid gap-2 text-xs text-muted-foreground lg:grid-cols-1">
          {job.location && (
            <div className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              <span className="truncate">{job.location}</span>
            </div>
          )}
          {(job.salary_min || job.salary_max) && (
            <div className="flex items-center gap-1">
              <DollarSign className="h-3 w-3" />
              <span className="truncate">UGX {job.salary_min?.toLocaleString() || "0"} - {job.salary_max?.toLocaleString() || "0"}/=</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>{formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
            </div>
            <div className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              <span>{applicantCount} {applicantCount === 1 ? "Applicant" : "Applicants"}</span>
            </div>
            {job.application_deadline && (
              <DeadlineCountdown deadline={job.application_deadline} />
            )}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(6rem,1.8fr)_repeat(3,minmax(2rem,1fr))] gap-1.5 pt-2 mt-auto border-t border-border/70">
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onApply(job);
            }}
            className="h-8 text-xs px-2"
          >
            Apply Now
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onView(job);
            }}
            className="h-8 text-xs px-1"
          >
            <Eye className="h-3 w-3" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs px-1"
            onClick={(e) => {
              e.stopPropagation();
              onContact(job);
            }}
          >
            <Phone className="h-3 w-3" />
          </Button>
          <ShareJobMenu job={job} />
        </div>
      </CardContent>
    </Card>
  );
};

export default JobCard;
