import { Link } from "react-router-dom";
import { Award, GraduationCap } from "lucide-react";
import Seo from "@/components/seo/Seo";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import CourseCard from "@/components/courses/CourseCard";
import { useMyCertificates, useMyEnrollments } from "@/hooks/useCourses";

/** Learner view: enrolled courses with progress plus earned certificates. */
const MyLearning = () => {
  const { data: enrollments = [], isLoading } = useMyEnrollments();
  const { data: certificates = [] } = useMyCertificates();

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-0">
      <Seo title="My Learning" noindex path="/my-learning" />

      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-lg font-bold">My Learning</h1>
            <p className="text-xs text-muted-foreground">Courses you are enrolled in</p>
          </div>
          <Button asChild size="sm" variant="outline"><Link to="/courses">Browse courses</Link></Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}
          </div>
        ) : enrollments.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <GraduationCap className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="mb-3 text-sm text-muted-foreground">You have not enrolled in a course yet.</p>
            <Button asChild size="sm"><Link to="/courses">Find a course</Link></Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {enrollments.filter((e: any) => e.course).map((e: any) => (
              <CourseCard key={e.id} course={e.course} progressPercent={e.progress_percent ?? 0} />
            ))}
          </div>
        )}

        {certificates.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">Certificates</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {certificates.map((c: any) => (
                <Card key={c.id}>
                  <CardContent className="flex items-center gap-3 p-3">
                    <Award className="h-6 w-6 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">Certificate #{c.certificate_number ?? c.id.slice(0, 8)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Issued {new Date(c.issued_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline"><Link to={`/courses/${c.course_id}`}>View course</Link></Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}
      </main>
      <Navigation />
    </div>
  );
};

export default MyLearning;
