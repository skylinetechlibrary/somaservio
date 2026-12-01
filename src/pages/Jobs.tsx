import { useNavigationState } from '@/hooks/useNavigationState';
import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import JobsSubNav from "@/components/jobs/JobsSubNav";
import Seo from "@/components/seo/Seo";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Briefcase, Search, Users, User, FileText, Building2, Sparkles } from "lucide-react";
import AIJobMatcher from "@/components/jobs/AIJobMatcher";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PostJobDialog from "@/components/jobs/PostJobDialog";
import JobDetailDialog from "@/components/jobs/JobDetailDialog";
import JobCard from "@/components/jobs/JobCard";
import ContactModal from "@/components/jobs/ContactModal";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { dedupeById } from "@/lib/stability";
import { useStableAsync } from "@/hooks/useStableAsync";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";
import { useJobApplications } from "@/hooks/useJobApplications";
import { fetchPublicProfiles } from "@/lib/public-profiles";
const Jobs = () => {
  const navigate = useNavigate();
  const { userId, appliedJobIds, checking, refresh: refreshApplications } = useJobApplications();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showAIMatcher, setShowAIMatcher] = useState(false);
  const [jobs, setJobs] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useNavigationState("pages/Jobs.tsx.searchQuery", "");
  const [selectedCategory, setSelectedCategory] = useNavigationState<string>("pages/Jobs.tsx.selectedCategory", "all");
  const [selectedJobType, setSelectedJobType] = useNavigationState<string>("pages/Jobs.tsx.selectedJobType", "all");
  const [sortBy, setSortBy] = useNavigationState<string>("pages/Jobs.tsx.sortBy", "newest");
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [contactJob, setContactJob] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { run } = useStableAsync();
  const checkUser = useCallback(async () => {
    const {
      data: {
        session
      }
    } = await supabase.auth.getSession();
    setUser(session?.user || null);
  }, []);
  const fetchCategories = useCallback(async () => {
    const {
      data
    } = await supabase.from("job_categories").select("*").order("name");
    setCategories(dedupeById(data || []));
  }, []);
  const fetchSavedJobs = useCallback(async () => {
    if (!user) return;
    const {
      data
    } = await supabase.from("saved_jobs").select("job_id").eq("user_id", user.id);
    setSavedJobIds(new Set(data?.map(s => s.job_id) || []));
  }, [user]);
  const fetchJobs = useCallback(async () => {
    await run(async (signal) => {
      const {
        data: jobsData,
        error
      } = await supabase.from("jobs").select(`id, job_title, job_description, job_type, location, contact, salary_min, salary_max, salary_scale, subject, class_level, requirements, responsibilities, application_deadline, created_at, thumbnail_url, user_id, category_id, subcategory_id, contact_instructions, emails, phone_numbers, job_categories(name), job_subcategories(name)`).order("created_at", {
        ascending: false
      }).abortSignal(signal);
      if (error) throw error;
      const jobsList = dedupeById(jobsData || []);
      const userIds = Array.from(new Set(jobsList.map((j: any) => j.user_id).filter(Boolean)));
      const jobIds = jobsList.map((j: any) => j.id);

      const [profilesRes, appsRes] = await Promise.all([
        userIds.length > 0
          ? fetchPublicProfiles(userIds, signal)
          : Promise.resolve({ data: [] as any[] }),
        jobIds.length > 0
          ? supabase.from("job_applications").select("job_id").in("job_id", jobIds).abortSignal(signal)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const profilesById: Record<string, any> = (profilesRes.data || []).reduce((acc: Record<string, any>, p: any) => {
        acc[p.id] = p;
        return acc;
      }, {});
      const countsById: Record<string, number> = {};
      (appsRes.data || []).forEach((a: any) => {
        countsById[a.job_id] = (countsById[a.job_id] || 0) + 1;
      });

      setJobs(jobsList.map((j: any) => ({
        ...j,
        profiles: profilesById[j.user_id] || null,
        applicants_count: countsById[j.id] || 0,
      })));
    }, { key: "jobs:list", cancelPrevious: true }).catch((error) => {
      console.error("Error fetching jobs:", error);
    }).finally(() => {
      setLoading(false);
    });
  }, [run]);
  useEffect(() => {
    checkUser();
    fetchCategories();
    fetchJobs();
  }, [checkUser, fetchCategories, fetchJobs]);
  useEffect(() => {
    if (user) fetchSavedJobs();
  }, [user, fetchSavedJobs]);

  // Deep-link: open job detail when ?job=<id> is in URL
  useEffect(() => {
    const jobId = searchParams.get("job");
    if (!jobId || jobs.length === 0) return;
    const found = jobs.find((j) => j.id === jobId);
    if (found) setSelectedJob(found);
  }, [searchParams, jobs]);

  // Realtime: update applicant counts when applications change
  useEffect(() => {
    const channel = supabase
      .channel("jobs-applicants-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "job_applications" },
        (payload) => {
          const jobId = (payload.new as any)?.job_id || (payload.old as any)?.job_id;
          if (!jobId) return;
          setJobs((prev) =>
            prev.map((j) =>
              j.id === jobId
                ? {
                    ...j,
                    applicants_count: Math.max(
                      0,
                      (j.applicants_count || 0) + (payload.eventType === "INSERT" ? 1 : payload.eventType === "DELETE" ? -1 : 0)
                    ),
                  }
                : j
            )
          );
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);
  const toggleSaveJob = async (jobId: string) => {
    if (!user) {
      toast.error("Please login to save jobs");
      navigate("/auth");
      return;
    }
    const isSaved = savedJobIds.has(jobId);
    if (isSaved) {
      const {
        error
      } = await supabase.from("saved_jobs").delete().eq("job_id", jobId).eq("user_id", user.id);
      if (!error) {
        setSavedJobIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(jobId);
          return newSet;
        });
        toast.success("Job removed from saved");
      }
    } else {
      const {
        error
      } = await supabase.from("saved_jobs").insert({
        job_id: jobId,
        user_id: user.id
      });
      if (!error) {
        setSavedJobIds(prev => new Set(prev).add(jobId));
        toast.success("Job saved successfully");
      }
    }
  };
  const filteredJobs = jobs.filter(job => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = job.job_title?.toLowerCase().includes(q) || job.job_description?.toLowerCase().includes(q) || job.subject?.toLowerCase().includes(q) || job.location?.toLowerCase().includes(q);
    const matchesCategory = selectedCategory === "all" || job.category_id === selectedCategory;
    const matchesJobType = selectedJobType === "all" || job.job_type === selectedJobType;
    return matchesSearch && matchesCategory && matchesJobType;
  });
  const sortedJobs = [...filteredJobs].sort((a, b) => {
    if (sortBy === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (sortBy === "deadline") {
      const da = a.application_deadline ? new Date(a.application_deadline).getTime() : Number.POSITIVE_INFINITY;
      const db = b.application_deadline ? new Date(b.application_deadline).getTime() : Number.POSITIVE_INFINITY;
      return da - db;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  const NavLinks = ({
    onNavigate
  }: {
    onNavigate?: () => void;
  }) => <>
      <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs justify-start" onClick={() => {
      navigate("/job-seekers");
      onNavigate?.();
    }}>
        <Users className="h-3 w-3 mr-1" />
        Job Seekers
      </Button>
      <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs justify-start" onClick={() => {
      navigate("/job-seeker-profile");
      onNavigate?.();
    }}>
        <User className="h-3 w-3 mr-1" />
        Job Profile
      </Button>
      <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs justify-start" onClick={() => {
      navigate("/my-applications");
      onNavigate?.();
    }}>
        <FileText className="h-3 w-3 mr-1" />
        Applications
      </Button>
      <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs justify-start" onClick={() => {
      navigate("/employer-dashboard");
      onNavigate?.();
    }}>
        <Building2 className="h-3 w-3 mr-1" />
        Employer
      </Button>
    </>;
  return <div className="min-h-screen bg-background">
    <Seo title="Education Jobs & Teaching Vacancies" description="Find teaching jobs and school vacancies across Uganda, posted by verified schools and employers." path="/jobs" />
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-2 sm:p-3 shadow-lg sticky top-0 z-50 px-[9px] py-0">
        <div className="container flex items-center justify-between gap-2 mx-0 my-0 px-0">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <ShellSidebarToggle />
            <Link to="/" className="lg:hidden">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-7 w-7 sm:h-8 sm:w-8 p-0">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-6 w-6 sm:h-7 sm:w-7 bg-white rounded-full border border-muted shadow-sm shrink-0" />
            <h1 className="font-bold text-white drop-shadow-sm text-sm sm:text-base">Jobs</h1>
            <span onClick={() => navigate("/job-seekers")} className="md:hidden ml-2 font-bold text-yellow-300 drop-shadow-sm text-sm cursor-pointer hover:text-yellow-200 transition-colors">
              job_Seekers
            </span>
            <JobsSubNav className="ml-2" />
          </div>
          
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Tablet & Desktop Navigation */}
            <div className="hidden md:flex items-center gap-1 lg:gap-2 justify-end">
              <div className="hidden md:flex lg:hidden items-center gap-1">
                <NavLinks />
              </div>
              <PostJobDialog onJobPosted={fetchJobs} />
            </div>
            
            {/* Mobile Menu */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild className="md:hidden">
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 w-8 p-0">
                  <Menu className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64 bg-gradient-to-b from-primary to-secondary text-white border-0">
                <div className="flex flex-col gap-2 mt-6">
                  <NavLinks onNavigate={() => setMobileMenuOpen(false)} />
                  <div className="pt-2 border-t border-white/20">
                    <PostJobDialog onJobPosted={() => {
                    fetchJobs();
                    setMobileMenuOpen(false);
                  }} />
                  </div>
                </div>
              </SheetContent>
            </Sheet>
            <ShellHeaderActions />
          </div>
        </div>
      </header>

      <main className="container mx-auto p-3 pb-24 md:pb-6">
        <div className="mb-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search jobs..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9 h-10" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-9 text-xs sm:text-sm">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(cat => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={selectedJobType} onValueChange={setSelectedJobType}>
              <SelectTrigger className="h-9 text-xs sm:text-sm">
                <SelectValue placeholder="Job Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="full_time">Full-time</SelectItem>
                <SelectItem value="part_time">Part-time</SelectItem>
                <SelectItem value="remote">Remote</SelectItem>
                <SelectItem value="contract">Contract</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-9 text-xs sm:text-sm col-span-2 sm:col-span-1">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="deadline">Deadline soonest</SelectItem>
              </SelectContent>
            </Select>
          </div>
           <div className="flex items-center justify-between text-xs sm:text-sm text-muted-foreground">
            <span>{filteredJobs.length} jobs found</span>
            <div className="flex items-center gap-2">
              <Button
                variant={showAIMatcher ? "default" : "outline"}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setShowAIMatcher(!showAIMatcher)}
              >
                <Sparkles className="h-3 w-3 mr-1" />
                AI Match
              </Button>
              <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => navigate("/my-applications")}>
                View Saved Jobs
              </Button>
            </div>
          </div>

          {showAIMatcher && (
            <AIJobMatcher mode="seeker" />
          )}
        </div>

        {loading ? <div className="text-center py-12">Loading jobs...</div> : filteredJobs.length === 0 ? <Card>
          <CardContent className="p-8 sm:p-12 text-center">
              <Briefcase className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground text-sm">No jobs found matching your criteria</p>
            </CardContent>
          </Card> : <JobsPaged jobs={sortedJobs} savedJobIds={savedJobIds} onSave={toggleSaveJob} onView={setSelectedJob} onApply={setSelectedJob} onContact={setContactJob} currentUserId={userId} appliedJobIds={appliedJobIds} checkingApplication={checking} onDeleted={fetchJobs} resetKey={JSON.stringify({ searchQuery, selectedCategory, selectedJobType, sortBy })} />}
      </main>

      {selectedJob && <JobDetailDialog job={selectedJob} isOpen={!!selectedJob} onClose={() => {
        setSelectedJob(null);
        if (searchParams.get("job")) {
          searchParams.delete("job");
          setSearchParams(searchParams, { replace: true });
        }
      }} onApply={() => {
      refreshApplications();
      setSelectedJob(null);
      fetchJobs();
    }} />}

      {contactJob && <ContactModal isOpen={!!contactJob} onClose={() => setContactJob(null)} job={contactJob} />}

      <Navigation />
    </div>;
};

interface JobsPagedProps {
  jobs: any[];
  savedJobIds: Set<string>;
  onSave: (id: string) => void;
  onView: (j: any) => void;
  onApply: (j: any) => void;
  onContact: (j: any) => void;
  currentUserId: string | null;
  appliedJobIds: Set<string>;
  checkingApplication: boolean;
  onDeleted: () => void;
  resetKey: string;
}

const JobsPaged = ({ jobs, savedJobIds, onSave, onView, onApply, onContact, currentUserId, appliedJobIds, checkingApplication, onDeleted, resetKey }: JobsPagedProps) => {
  const { page, setPage, totalPages, pageItems, total } = usePagination(jobs, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey,
  });
  return (
    <>
      <div className="card-grid-stable grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {pageItems.map(job => <JobCard key={job.id} job={job} isSaved={savedJobIds.has(job.id)} onSave={onSave} onView={onView} onApply={onApply} onContact={onContact} currentUserId={currentUserId} hasApplied={appliedJobIds.has(job.id)} checkingApplication={checkingApplication} onDeleted={onDeleted} />)}
      </div>
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} totalItems={total} pageSize={PUBLIC_PAGE_SIZE} />
    </>
  );
};

export default Jobs;