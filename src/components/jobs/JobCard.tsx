import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bookmark, BookmarkCheck, MapPin, DollarSign, Clock, Eye, Phone } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface JobCardProps {
  job: any;
  isSaved: boolean;
  onSave: (jobId: string) => void;
  onView: (job: any) => void;
  onApply: (job: any) => void;
  onContact: (job: any) => void;
}

const JobCard = ({ job, isSaved, onSave, onView, onApply, onContact }: JobCardProps) => {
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
    <Card className="shadow-sm hover:shadow-md transition-all">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base mb-1 line-clamp-1">
              {job.job_title}
            </CardTitle>
            <CardDescription className="text-xs line-clamp-1">
              {job.profiles?.first_name} {job.profiles?.last_name}
              {job.profiles?.school_or_workplace && ` • ${job.profiles.school_or_workplace}`}
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              onSave(job.id);
            }}
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4 text-primary" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-2 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {job.job_categories && (
            <Badge variant="secondary" className="text-xs">{job.job_categories.name}</Badge>
          )}
          {job.job_type && (
            <Badge variant="outline" className="text-xs">{getJobTypeLabel(job.job_type)}</Badge>
          )}
          {job.subject && (
            <Badge variant="outline" className="text-xs">{job.subject}</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {job.location && (
            <div className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {job.location}
            </div>
          )}
          {(job.salary_min || job.salary_max) && (
            <div className="flex items-center gap-1">
              <DollarSign className="h-3 w-3" />
              UGX {job.salary_min?.toLocaleString() || "0"} - {job.salary_max?.toLocaleString() || "0"}/=
            </div>
          )}
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2">
          <Button 
            size="sm" 
            className="flex-1 h-8 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              onApply(job);
            }}
          >
            Apply Now
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-8 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              onView(job);
            }}
          >
            <Eye className="h-3 w-3 mr-1" />
            View
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-8 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              onContact(job);
            }}
          >
            <Phone className="h-3 w-3 mr-1" />
            Contact
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default JobCard;
