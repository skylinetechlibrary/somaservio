import { Link } from "react-router-dom";
import "flag-icons/css/flag-icons.min.css";
import { ArrowRight, Briefcase, Eye, GraduationCap, Heart, MoreVertical, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import OptimizedImage from "@/components/OptimizedImage";
import { getOptimizedImageUrl } from "@/lib/image-utils";
import { formatUGX, type Course } from "@/hooks/useCourses";
import { cn } from "@/lib/utils";

interface Props {
  course: Course;
  /** Enrolled learners see their progress on the card. */
  progressPercent?: number | null;
  displayMode?: "grid" | "list";
}

const getFlagCode = (flag: string | null | undefined) => {
  if (!flag) return null;
  const points = Array.from(flag).map((character) => character.codePointAt(0));
  if (points.length !== 2 || points.some((point) => !point || point < 0x1f1e6 || point > 0x1f1ff)) return null;
  return points.map((point) => String.fromCharCode((point as number) - 0x1f1e6 + 97)).join("");
};

const CourseCard = ({ course, progressPercent, displayMode = "grid" }: Props) => {
  const ownerName = `${course.owner?.first_name ?? ""} ${course.owner?.last_name ?? ""}`.trim();
  const instructor = course.school?.name || ownerName || "SOMA KONNECT";
  const avatarUrl = course.school?.logo_url || course.owner?.avatar_url || undefined;
  const initials = instructor.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const creatorFlag = course.owner?.country?.flag_emoji || course.country?.flag_emoji;
  const creatorCountry = course.owner?.country?.name || course.country?.name;
  const creatorFlagCode = getFlagCode(creatorFlag);
  const isAcademic = course.course_type === "academic";
  const taxonomy = [course.curriculum?.name, course.klass?.name, course.subject?.name].filter(Boolean).join(", ");

  return (
    <Link
      to={`/courses/${course.id}`}
      className={cn(
        "group flex min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg",
        displayMode === "list" ? "flex-row" : "flex-col",
      )}
    >
      <div className={cn(
        "relative overflow-hidden bg-muted",
        displayMode === "list" ? "min-h-40 w-[38%] shrink-0 sm:aspect-video sm:min-h-0" : "aspect-[4/3] w-full sm:aspect-video",
      )}>
        {course.cover_url ? (
          <OptimizedImage
            src={getOptimizedImageUrl(course.cover_url, { width: 720, quality: 76 })}
            alt={course.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-secondary/10 to-accent/10">
            {isAcademic ? <GraduationCap className="h-12 w-12 text-primary" /> : <Briefcase className="h-12 w-12 text-primary" />}
          </div>
        )}
        <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-card/95 text-foreground shadow-sm" aria-hidden="true">
          <Heart className="h-4 w-4" />
        </span>
      </div>

      <div className={cn("flex min-w-0 flex-1 flex-col", displayMode === "list" ? "p-3" : "p-3.5 sm:p-4")}>
        <div className="mb-3 flex min-w-0 items-center gap-2">
          <Avatar className="h-7 w-7 border border-border">
            <AvatarImage src={avatarUrl} alt="" className="object-cover" />
            <AvatarFallback className="bg-primary/10 text-[9px] font-bold text-primary">{initials}</AvatarFallback>
          </Avatar>
          <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            By <span className="font-medium text-secondary">{instructor}</span>
          </p>
          <MoreVertical className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <h3 className="line-clamp-2 min-w-0 flex-1 text-sm font-bold uppercase leading-snug text-foreground sm:text-[15px]">{course.title}</h3>
          {creatorFlag && (
            <span className="flex h-5 w-7 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-muted text-base leading-none" title={creatorCountry || "Creator country"} aria-label={creatorCountry || "Creator country"}>
              {creatorFlagCode ? <span className={`fi fi-${creatorFlagCode} h-full w-full bg-cover`} /> : creatorFlag}
            </span>
          )}
        </div>

        {isAcademic ? (
          <div className="mt-1 space-y-0.5 text-xs leading-snug text-muted-foreground">
            {course.curriculum?.name && <p className="truncate">{course.curriculum.name}</p>}
            {taxonomy && <p className="line-clamp-1 text-foreground/80">{[course.klass?.name, course.subject?.name].filter(Boolean).join(", ")}</p>}
          </div>
        ) : (
          <div className="mt-1 flex flex-wrap gap-1">
            {course.industry && <Badge variant="outline" className="text-[10px]">{course.industry}</Badge>}
            {course.skill && <Badge variant="outline" className="text-[10px]">{course.skill}</Badge>}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <Badge variant="outline" className={cn(
            "px-2.5 py-0.5 text-[11px] font-bold uppercase",
            course.price === 0
              ? "border-accent bg-accent text-accent-foreground group-hover:text-accent-foreground"
              : "border-primary/30 bg-primary/10 text-primary group-hover:text-primary",
          )}>
            {course.price === 0 ? "Free" : formatUGX(course.price, course.currency)}
          </Badge>
          <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <strong className="text-amber-500">{Number(course.rating_avg || 0).toFixed(1)}</strong>
            ({course.rating_count})
          </span>
        </div>

        {typeof progressPercent === "number" && (
          <div className="space-y-1 pt-3">
            <Progress value={progressPercent} className="h-1.5" />
            <p className="text-[10px] text-muted-foreground">{progressPercent}% complete</p>
          </div>
        )}

        <div className={cn("mt-3 items-center justify-around border-y border-border/70 py-2 text-[11px] text-muted-foreground", displayMode === "list" ? "hidden sm:flex" : "flex")}>
          <span className="flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5 text-secondary" />{course.difficulty || "All levels"}</span>
          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-primary" />{course.enrollment_count}</span>
          <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5 text-secondary" />{course.view_count || 0}</span>
        </div>

        <div className="mt-3 flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-secondary to-primary text-sm font-semibold text-primary-foreground shadow-md transition-opacity group-hover:opacity-90">
          Start Learning <ArrowRight className="h-4 w-4" />
        </div>
      </div>
    </Link>
  );
};

export default CourseCard;
