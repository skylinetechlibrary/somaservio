import { useNavigationState } from '@/hooks/useNavigationState';
import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, Check, ChevronDown, GraduationCap, Grid2X2, List, Plus, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import Seo from "@/components/seo/Seo";
import Navigation from "@/components/Navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import CourseCard from "@/components/courses/CourseCard";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";
import { COURSE_TYPES, DIFFICULTIES, useCourseDiscovery, useRecommendedCourses, type CourseFilters } from "@/hooks/useCourses";
import { useCountries, useCurricula, useCurriculumEducationLevels, useCurriculumClasses } from "@/hooks/useCurriculum";
import { cn } from "@/lib/utils";

/** Public courses marketplace: curriculum-aware discovery for every SOMA audience. */
const Courses = () => {
  const [filters, setFilters] = useNavigationState<CourseFilters>("pages/Courses.tsx.filters", { courseType: "all", pricing: "all", sort: "new" });
  const [showFilters, setShowFilters] = useNavigationState("pages/Courses.tsx.showFilters", false);
  const [viewMode, setViewMode] = useNavigationState<"grid" | "list">("pages/Courses.tsx.viewMode", "grid");
  const patch = (p: Partial<CourseFilters>) => setFilters((f) => ({ ...f, ...p }));

  const { countries } = useCountries();
  const { curricula } = useCurricula(filters.countryId, null);
  const { levels } = useCurriculumEducationLevels(filters.countryId, filters.curriculumId);
  const { classes } = useCurriculumClasses(filters.curriculumId, filters.educationLevel);

  const { data: courses = [], isLoading } = useCourseDiscovery(filters);
  const { data: recommended = [] } = useRecommendedCourses(4);
  const { page, setPage, totalPages, pageItems } = usePagination(courses, { pageSize: PUBLIC_PAGE_SIZE, resetKey: filters });

  const isAcademic = filters.courseType === "academic" || filters.courseType === "all";
  const mobilePrimaryTypes = COURSE_TYPES.filter((type) => ["academic", "vocational", "creative"].includes(type.value));
  const mobileMoreTypes = COURSE_TYPES.filter((type) => ["professional", "career"].includes(type.value));
  const isMoreActive = mobileMoreTypes.some((type) => type.value === filters.courseType);

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-0">
      <Seo
        title="Courses — Academic, Professional & Vocational Learning"
        description="Browse curriculum-aligned academic courses plus professional and vocational skills training from schools, teachers and verified creators across Africa."
        path="/courses"
      />

      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4 sm:py-4">
          <div className="flex items-center gap-2.5">
            <ShellSidebarToggle />
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold leading-tight">Courses</h1>
              <p className="text-xs text-muted-foreground">Learn a syllabus topic or life skill</p>
            </div>
          </div>
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm" className="rounded-xl border-0 bg-muted px-3 text-xs shadow-none">
                <Link to="/my-learning"><Bookmark className="h-3.5 w-3.5 text-secondary" />My Learning</Link>
              </Button>
              <Button asChild size="sm" className="rounded-xl bg-gradient-to-r from-secondary to-primary px-4 text-xs shadow-md">
                <Link to="/courses/manage"><Plus className="h-3.5 w-3.5" />Create</Link>
              </Button>
              <ShellHeaderActions />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-4 sm:py-5">
        {recommended.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">Recommended for you</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {recommended.map((c) => <CourseCard key={c.id} course={c} displayMode={viewMode} />)}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <Tabs value={filters.courseType ?? "all"} onValueChange={(v) => patch({ courseType: v as CourseFilters["courseType"] })}>
            <TabsList className="flex h-auto w-full justify-start gap-1.5 overflow-x-auto bg-transparent p-0 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:hidden">
              <TabsTrigger value="all" className="h-9 rounded-xl border border-border bg-card px-3 text-xs data-[state=active]:border-foreground data-[state=active]:bg-foreground data-[state=active]:text-background sm:px-4">All</TabsTrigger>
              {mobilePrimaryTypes.map((t) => <TabsTrigger key={t.value} value={t.value} className="h-9 rounded-xl border border-border bg-card px-3 text-xs data-[state=active]:border-foreground data-[state=active]:bg-foreground data-[state=active]:text-background">{t.label}</TabsTrigger>)}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className={cn("h-9 shrink-0 rounded-xl px-3 text-xs", isMoreActive && "border-foreground bg-foreground text-background hover:bg-foreground hover:text-background")}>
                    More <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-44">
                  {mobileMoreTypes.map((type) => (
                    <DropdownMenuItem key={type.value} onSelect={() => patch({ courseType: type.value })} className="justify-between">
                      {type.label}{filters.courseType === type.value && <Check className="h-4 w-4 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </TabsList>
            <TabsList className="hidden h-auto w-full justify-start gap-2 overflow-x-auto bg-transparent p-0 pb-1 sm:flex">
              <TabsTrigger value="all" className="h-9 rounded-xl border border-border bg-card px-4 text-xs data-[state=active]:border-foreground data-[state=active]:bg-foreground data-[state=active]:text-background">All</TabsTrigger>
              {COURSE_TYPES.map((type) => <TabsTrigger key={type.value} value={type.value} className="h-9 rounded-xl border border-border bg-card px-4 text-xs data-[state=active]:border-foreground data-[state=active]:bg-foreground data-[state=active]:text-background">{type.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={filters.search ?? ""}
                onChange={(e) => patch({ search: e.target.value })}
                placeholder="Search syllabus, topic..."
                className="h-10 rounded-xl border-border bg-card pl-9 text-xs"
              />
            </div>

            <Button size="sm" className="h-10 rounded-xl bg-gradient-to-r from-secondary to-accent px-3" onClick={() => patch({ sort: "rating" })}>
              <Sparkles className="h-4 w-4" /> <span className="hidden min-[380px]:inline">AI</span>
            </Button>
            <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-border">
              <Button variant={viewMode === "grid" ? "secondary" : "ghost"} size="icon" className="h-10 w-10 rounded-none" onClick={() => setViewMode("grid")} aria-label="Grid view"><Grid2X2 className="h-4 w-4" /></Button>
              <Button variant={viewMode === "list" ? "secondary" : "ghost"} size="icon" className="h-10 w-10 rounded-none" onClick={() => setViewMode("list")} aria-label="List view"><List className="h-4 w-4" /></Button>
            </div>
            <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl sm:hidden" onClick={() => setShowFilters((value) => !value)} aria-label="Course filters">
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </div>

          {(filters.curriculumId || filters.educationLevel || filters.classId) && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filters.curriculumId && <Badge variant="outline" className="shrink-0 border-secondary/30 bg-secondary/5 text-[10px] text-secondary">{curricula.find((c) => c.id === filters.curriculumId)?.name}<X className="ml-1 h-3 w-3" /></Badge>}
              {filters.educationLevel && <Badge variant="outline" className="shrink-0 border-primary/20 bg-primary/5 text-[10px] text-primary">{levels.find((l) => l.id === filters.educationLevel)?.name}<X className="ml-1 h-3 w-3" /></Badge>}
              {filters.classId && <Badge variant="outline" className="shrink-0 text-[10px]">{classes.find((c) => c.id === filters.classId)?.name}<X className="ml-1 h-3 w-3" /></Badge>}
              <Button variant="link" size="sm" className="ml-auto h-6 px-1 text-[10px] text-muted-foreground" onClick={() => patch({ curriculumId: null, educationLevel: null, classId: null })}>Reset</Button>
            </div>
          )}

          <div className={`${showFilters ? "flex" : "hidden"} flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 sm:flex sm:border-0 sm:bg-transparent sm:p-0`}>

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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-[430px] rounded-2xl" />)}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <GraduationCap className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No courses match these filters yet.</p>
          </div>
        ) : (
          <>
            <div className={viewMode === "list" ? "grid grid-cols-1 gap-4 lg:grid-cols-2" : "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"}>
              {pageItems.map((c) => <CourseCard key={c.id} course={c} displayMode={viewMode} />)}
            </div>
            <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </main>
      <Navigation />
    </div>
  );
};

export default Courses;
