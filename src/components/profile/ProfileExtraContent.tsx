import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import OptimizedImage from "@/components/OptimizedImage";
import CourseCard from "@/components/courses/CourseCard";
import { ServiceProductCard } from "@/components/services/ServiceProductCard";
import type { Course } from "@/hooks/useCourses";

export default function ProfileExtraContent({ content }: { content?: { jobs: any[]; goods: any[]; courses: Course[]; services: any[] } }) {
  if (!content) return null;
  return <>{["jobs", "goods", "courses", "services"].map((key) => <TabsContent key={key} value={key}>
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {key === "courses" && content.courses.map((course) => <CourseCard key={course.id} course={course} />)}
      {(key === "goods" || key === "services") && content[key].map((product) => <ServiceProductCard key={product.id} product={product} />)}
      {key === "jobs" && content.jobs.map((job) => <Link key={job.id} to={`/jobs?job=${job.id}`} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm hover:border-primary">
        {job.thumbnail_url && <OptimizedImage src={job.thumbnail_url} alt={job.job_title} className="aspect-video w-full object-cover" />}
        <div className="space-y-2 p-3"><h3 className="line-clamp-2 font-semibold">{job.job_title}</h3><p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{job.location}</p><p className="line-clamp-2 text-sm text-muted-foreground">{job.job_description}</p><span className="text-sm font-medium text-primary">View Job Details</span></div>
      </Link>)}
    </div>
  </TabsContent>)}</>;
}