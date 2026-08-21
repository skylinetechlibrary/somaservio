import { Link } from "react-router-dom";
import { Star, Users, GraduationCap, Briefcase } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatUGX, type Course } from "@/hooks/useCourses";

interface Props {
  course: Course;
  /** Enrolled learners see their progress on the card. */
  progressPercent?: number | null;
}

const CourseCard = ({ course, progressPercent }: Props) => {
  const instructor = course.school?.name
    ?? `${course.owner?.first_name ?? ""} ${course.owner?.last_name ?? ""}`.trim()
    ?? "SOMA Konnect";
  const isAcademic = course.course_type === "academic";

  return (
    <Link
      to={`/courses/${course.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-muted">
        {course.cover_url ? (
          <img
            src={course.cover_url}
            alt={course.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/10 to-secondary/10">
            {isAcademic ? <GraduationCap className="h-8 w-8 text-primary" /> : <Briefcase className="h-8 w-8 text-primary" />}
          </div>
        )}
        <Badge className="absolute left-2 top-2 capitalize" variant="secondary">{course.course_type}</Badge>
        <Badge className="absolute right-2 top-2" variant={course.price === 0 ? "default" : "outline"}>
          {course.price === 0 ? "Free" : formatUGX(course.price, course.currency)}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{course.title}</h3>
        <p className="truncate text-xs text-muted-foreground">{instructor}</p>

        {isAcademic && (
          <div className="flex flex-wrap gap-1">
            {course.curriculum?.name && <Badge variant="outline" className="text-[10px]">{course.curriculum.name}</Badge>}
            {course.klass?.name && <Badge variant="outline" className="text-[10px]">{course.klass.name}</Badge>}
            {course.subject?.name && <Badge variant="outline" className="text-[10px]">{course.subject.name}</Badge>}
          </div>
        )}
        {!isAcademic && (course.industry || course.skill) && (
          <div className="flex flex-wrap gap-1">
            {course.industry && <Badge variant="outline" className="text-[10px]">{course.industry}</Badge>}
            {course.skill && <Badge variant="outline" className="text-[10px]">{course.skill}</Badge>}
          </div>
        )}

        <div className="mt-auto flex items-center gap-3 pt-1.5 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {Number(course.rating_avg || 0).toFixed(1)} ({course.rating_count})
          </span>
          <span className="flex items-center gap-1"><Users className="h-3 w-3" />{course.enrollment_count}</span>
        </div>

        {typeof progressPercent === "number" && (
          <div className="space-y-1 pt-1">
            <Progress value={progressPercent} className="h-1.5" />
            <p className="text-[10px] text-muted-foreground">{progressPercent}% complete</p>
          </div>
        )}
      </div>
    </Link>
  );
};

export default CourseCard;
