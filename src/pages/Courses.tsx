import { useState } from "react";
import { Link } from "react-router-dom";
import { GraduationCap, Search, Plus } from "lucide-react";
import Seo from "@/components/seo/Seo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CourseCard from "@/components/courses/CourseCard";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";
import { COURSE_TYPES, DIFFICULTIES, useCourseDiscovery, useRecommendedCourses, type CourseFilters } from "@/hooks/useCourses";
import { useCountries, useCurricula, useCurriculumEducationLevels, useCurriculumClasses } from "@/hooks/useCurriculum";

/** Public courses marketplace: curriculum-aware discovery for every SOMA audience. */
const Courses = () => {
  const [filters, setFilters] = useState<CourseFilters>({ courseType: "all", pricing: "all", sort: "new" });
  const patch = (p: Partial<CourseFilters>) => setFilters((f) => ({ ...f, ...p }));

  const { countries } = useCountries();
  const { curricula } = useCurricula(filters.countryId, null);
  const { levels } = useCurriculumEducationLevels(filters.countryId, filters.curriculumId);
  const { classes } = useCurriculumClasses(filters.curriculumId, filters.educationLevel);

  const { data: courses = [], isLoading } = useCourseDiscovery(filters);
  const { data: recommended = [] } = useRecommendedCourses(4);
  const { page, setPage, totalPages, pageItems } = usePagination(courses, { pageSize: PUBLIC_PAGE_SIZE, resetKey: filters });

  const isAcademic = filters.courseType === "academic" || filters.courseType === "all";

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title="Courses — Academic, Professional & Vocational Learning"
        description="Browse curriculum-aligned academic courses plus professional and vocational skills training from schools, teachers and verified creators across Africa."
        path="/courses"
      />

      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-lg font-bold leading-tight sm:text-xl">Courses</h1>
              <p className="text-xs text-muted-foreground">Learn a syllabus topic or a life-changing skill</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm"><Link to="/my-learning">My Learning</Link></Button>
            <Button asChild size="sm"><Link to="/courses/manage"><Plus className="mr-1 h-4 w-4" />Create Course</Link></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5">
        {recommended.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">Recommended for you</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {recommended.map((c) => <CourseCard key={c.id} course={c} />)}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <Tabs value={filters.courseType ?? "all"} onValueChange={(v) => patch({ courseType: v as any })}>
            <TabsList className="flex w-full overflow-x-auto">
              <TabsTrigger value="all">All</TabsTrigger>
              {COURSE_TYPES.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={filters.search ?? ""}
                onChange={(e) => patch({ search: e.target.value })}
                placeholder="Search courses"
                className="h-9 pl-8"
              />
            </div>

            <Select value={filters.countryId ?? "all"} onValueChange={(v) => patch({ countryId: v === "all" ? null : v, curriculumId: null, educationLevel: null, classId: null })}>
              <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Country" /></SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="all">All countries</SelectItem>
                {countries.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>

            {isAcademic && (
              <>
                <Select value={filters.curriculumId ?? "all"} onValueChange={(v) => patch({ curriculumId: v === "all" ? null : v, educationLevel: null, classId: null })}>
                  <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Curriculum" /></SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="all">All curricula</SelectItem>
                    {curricula.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Select value={filters.educationLevel ?? "all"} onValueChange={(v) => patch({ educationLevel: v === "all" ? null : v, classId: null })} disabled={!filters.curriculumId}>
                  <SelectTrigger className="h-9 w-[140px]"><SelectValue placeholder="Level" /></SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="all">All levels</SelectItem>
                    {levels.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Select value={filters.classId ?? "all"} onValueChange={(v) => patch({ classId: v === "all" ? null : v })}>
                  <SelectTrigger className="h-9 w-[130px]"><SelectValue placeholder="Class" /></SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="all">All classes</SelectItem>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </>
            )}

            <Select value={filters.difficulty ?? "all"} onValueChange={(v) => patch({ difficulty: v === "all" ? null : v })}>
              <SelectTrigger className="h-9 w-[130px]"><SelectValue placeholder="Level" /></SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="all">Any difficulty</SelectItem>
                {DIFFICULTIES.map((d) => <SelectItem key={d} value={d} className="capitalize">{d}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filters.pricing ?? "all"} onValueChange={(v) => patch({ pricing: v as any })}>
              <SelectTrigger className="h-9 w-[120px]"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="all">All prices</SelectItem>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.sort ?? "new"} onValueChange={(v) => patch({ sort: v as any })}>
              <SelectTrigger className="h-9 w-[130px]"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="new">Newest</SelectItem>
                <SelectItem value="popular">Most enrolled</SelectItem>
                <SelectItem value="rating">Top rated</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </section>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <GraduationCap className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No courses match these filters yet.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {pageItems.map((c) => <CourseCard key={c.id} course={c} />)}
            </div>
            <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </main>
    </div>
  );
};

export default Courses;
