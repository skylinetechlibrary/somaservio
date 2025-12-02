import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Briefcase, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PostJobDialog from "@/components/jobs/PostJobDialog";
import JobDetailDialog from "@/components/jobs/JobDetailDialog";
import JobCard from "@/components/jobs/JobCard";
import ContactModal from "@/components/jobs/ContactModal";

const Jobs = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedJobType, setSelectedJobType] = useState<string>("all");
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [contactJob, setContactJob] = useState<any>(null);

  useEffect(() => {
    checkUser();
    fetchCategories();
    fetchJobs();
  }, []);

  useEffect(() => {
    if (user) fetchSavedJobs();
  }, [user]);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };

  const fetchCategories = async () => {
    const { data } = await supabase.from("job_categories").select("*").order("name");
    setCategories(data || []);
  };

  const fetchSavedJobs = async () => {
    if (!user) return;
    const { data } = await supabase.from("saved_jobs").select("job_id").eq("user_id", user.id);
    setSavedJobIds(new Set(data?.map(s => s.job_id) || []));
  };

  const fetchJobs = async () => {
    try {
      const { data: jobsData, error } = await supabase
        .from("jobs")
        .select(`*, job_categories(name), job_subcategories(name)`)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const jobsList = jobsData || [];
      const userIds = Array.from(new Set(jobsList.map((j: any) => j.user_id).filter(Boolean)));

      let profilesById: Record<string, any> = {};
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, school_or_workplace")
          .in("id", userIds);
        profilesById = (profilesData || []).reduce((acc: Record<string, any>, p: any) => {
          acc[p.id] = p;
          return acc;
        }, {});
      }

      setJobs(jobsList.map((j: any) => ({ ...j, profiles: profilesById[j.user_id] || null })));
    } catch (error) {
      console.error("Error fetching jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSaveJob = async (jobId: string) => {
    if (!user) {
      toast.error("Please login to save jobs");
      navigate("/auth");
      return;
    }

    const isSaved = savedJobIds.has(jobId);
    if (isSaved) {
      const { error } = await supabase.from("saved_jobs").delete().eq("job_id", jobId).eq("user_id", user.id);
      if (!error) {
        setSavedJobIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(jobId);
          return newSet;
        });
        toast.success("Job removed from saved");
      }
    } else {
      const { error } = await supabase.from("saved_jobs").insert({ job_id: jobId, user_id: user.id });
      if (!error) {
        setSavedJobIds(prev => new Set(prev).add(jobId));
        toast.success("Job saved successfully");
      }
    }
  };

  const filteredJobs = jobs.filter(job => {
    const matchesSearch = job.job_title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.job_description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.subject?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || job.category_id === selectedCategory;
    const matchesJobType = selectedJobType === "all" || job.job_type === selectedJobType;
    return matchesSearch && matchesCategory && matchesJobType;
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 px-2">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-7 w-7 bg-white rounded-full border border-muted shadow-sm" />
            <h1 className="font-bold text-white drop-shadow-sm text-base">Jobs</h1>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs" onClick={() => navigate("/job-seeker-profile")}>
              My Profile
            </Button>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs" onClick={() => navigate("/my-applications")}>
              Applications
            </Button>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs" onClick={() => navigate("/employer-dashboard")}>
              Employer
            </Button>
            <PostJobDialog onJobPosted={fetchJobs} />
          </div>
        </div>
      </header>

      <main className="container mx-auto p-3 pb-24 md:pb-6">
        <div className="mb-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search jobs by title, description, or subject..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-10" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(cat => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={selectedJobType} onValueChange={setSelectedJobType}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Job Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="full_time">Full-time</SelectItem>
                <SelectItem value="part_time">Part-time</SelectItem>
                <SelectItem value="remote">Remote</SelectItem>
                <SelectItem value="contract">Contract</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{filteredJobs.length} jobs found</span>
            <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => navigate("/my-applications")}>View Saved Jobs</Button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading jobs...</div>
        ) : filteredJobs.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No jobs found matching your criteria</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredJobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                isSaved={savedJobIds.has(job.id)}
                onSave={toggleSaveJob}
                onView={setSelectedJob}
                onApply={setSelectedJob}
                onContact={setContactJob}
              />
            ))}
          </div>
        )}
      </main>

      {selectedJob && (
        <JobDetailDialog
          job={selectedJob}
          isOpen={!!selectedJob}
          onClose={() => setSelectedJob(null)}
          onApply={() => { setSelectedJob(null); fetchJobs(); }}
        />
      )}

      {contactJob && (
        <ContactModal isOpen={!!contactJob} onClose={() => setContactJob(null)} job={contactJob} />
      )}

      <Navigation />
    </div>
  );
};

export default Jobs;
