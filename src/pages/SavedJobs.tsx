import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Bookmark, BookmarkCheck, MapPin, DollarSign, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { formatDistanceToNow } from "date-fns";
import JobDetailDialog from "@/components/jobs/JobDetailDialog";

const SavedJobs = () => {
  const navigate = useNavigate();
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<any>(null);

  useEffect(() => {
    fetchSavedJobs();
  }, []);

  const fetchSavedJobs = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("saved_jobs")
        .select(`
          *,
          jobs (
            *,
            job_categories(name),
            job_subcategories(name),
            profiles(first_name, last_name, school_or_workplace)
          )
        `)
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSavedJobs(data || []);
    } catch (error) {
      console.error("Error fetching saved jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  const unsaveJob = async (savedJobId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    const { error } = await supabase
      .from("saved_jobs")
      .delete()
      .eq("id", savedJobId);

    if (!error) {
      setSavedJobs(prev => prev.filter(sj => sj.id !== savedJobId));
    }
  };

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
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Bookmark className="h-5 w-5" />
          <h1 className="font-bold text-white text-base">Saved Jobs</h1>
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-3">
        {loading ? (
          <div className="text-center py-12">Loading saved jobs...</div>
        ) : savedJobs.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Bookmark className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No saved jobs yet</p>
              <Button onClick={() => navigate("/jobs")} className="mt-4">
                Browse Jobs
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {savedJobs.map((savedJob) => {
              const job = savedJob.jobs;
              return (
                <Card 
                  key={savedJob.id} 
                  className="shadow-sm hover:shadow-md transition-all cursor-pointer"
                  onClick={() => setSelectedJob(job)}
                >
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-base mb-1 line-clamp-1">
                          {job.job_title}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {job.profiles?.first_name} {job.profiles?.last_name}
                          {job.profiles?.school_or_workplace && ` • ${job.profiles.school_or_workplace}`}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 shrink-0"
                        onClick={(e) => unsaveJob(savedJob.id, e)}
                      >
                        <BookmarkCheck className="h-4 w-4 text-primary" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-2 space-y-2">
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
                      {job.class_level && (
                        <Badge variant="outline" className="text-xs">{job.class_level}</Badge>
                      )}
                    </div>

                    <p className="text-sm text-muted-foreground line-clamp-2">{job.job_description}</p>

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
                        Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {selectedJob && (
        <JobDetailDialog 
          job={selectedJob} 
          isOpen={!!selectedJob}
          onClose={() => setSelectedJob(null)}
          onApply={() => {
            setSelectedJob(null);
            fetchSavedJobs();
          }}
        />
      )}

      <Navigation />
    </div>
  );
};

export default SavedJobs;