import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, Briefcase, MapPin, DollarSign, User } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";

const Jobs = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [posting, setPosting] = useState(false);
  const [formData, setFormData] = useState({
    job_title: "",
    job_description: "",
    contact: "",
    salary_scale: "",
    location: "",
  });

  useEffect(() => {
    checkUser();
    fetchJobs();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };

  const fetchJobs = async () => {
    try {
      // Fetch jobs first without relying on implicit FK relationships
      const { data: jobsData, error: jobsError } = await supabase
        .from("jobs")
        .select("*")
        .order("created_at", { ascending: false });

      if (jobsError) throw jobsError;

      const jobsList = jobsData || [];
      const userIds = Array.from(new Set(jobsList.map((j: any) => j.user_id).filter(Boolean)));

      // Fetch related profiles explicitly and merge on the client
      let profilesById: Record<string, any> = {};
      if (userIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, school_or_workplace, qualification")
          .in("id", userIds);

        if (profilesError) throw profilesError;
        profilesById = (profilesData || []).reduce((acc: Record<string, any>, p: any) => {
          acc[p.id] = p;
          return acc;
        }, {});
      }

      const merged = jobsList.map((j: any) => ({
        ...j,
        profiles: profilesById[j.user_id] || null,
      }));

      setJobs(merged);
    } catch (error) {
      console.error("Error fetching jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please login to post a job");
      navigate("/auth");
      return;
    }

    setPosting(true);
    try {
      const { error } = await supabase.from("jobs").insert({
        user_id: user.id,
        ...formData,
      });

      if (error) throw error;
      toast.success("Job posted successfully!");
      setOpen(false);
      setFormData({
        job_title: "",
        job_description: "",
        contact: "",
        salary_scale: "",
        location: "",
      });
      fetchJobs();
    } catch (error: any) {
      toast.error(error.message || "Failed to post job");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Home
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-8 w-8 bg-white rounded-full border border-muted shadow-sm" />
            <h1 className="font-bold text-white drop-shadow-sm text-xl">Jobs</h1>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary">Post a Job</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Post a New Job</DialogTitle>
                <DialogDescription>Fill in the job details below</DialogDescription>
              </DialogHeader>
              <form onSubmit={handlePostJob} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="job_title">Job Title *</Label>
                  <Input
                    id="job_title"
                    value={formData.job_title}
                    onChange={(e) => setFormData({ ...formData, job_title: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job_description">Job Description *</Label>
                  <Textarea
                    id="job_description"
                    value={formData.job_description}
                    onChange={(e) => setFormData({ ...formData, job_description: e.target.value })}
                    rows={5}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salary_scale">Salary Scale</Label>
                  <Input
                    id="salary_scale"
                    value={formData.salary_scale}
                    onChange={(e) => setFormData({ ...formData, salary_scale: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact">Contact</Label>
                  <Input
                    id="contact"
                    value={formData.contact}
                    onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                  />
                </div>
                <Button type="submit" disabled={posting} className="w-full">
                  {posting ? "Posting..." : "Post Job"}
                </Button>
              </form>
            </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        {loading ? (
          <div className="text-center">Loading jobs...</div>
        ) : jobs.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No jobs available yet. Be the first to post!</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {jobs.map((job) => (
              <Card key={job.id} className="shadow-card hover:shadow-elegant transition-all">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    {job.job_title}
                  </CardTitle>
                  <CardDescription className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Posted by: {job.profiles?.first_name} {job.profiles?.last_name}
                    {job.profiles?.school_or_workplace && ` - ${job.profiles.school_or_workplace}`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm">{job.job_description}</p>
                  {job.location && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      {job.location}
                    </div>
                  )}
                  {job.salary_scale && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <DollarSign className="h-4 w-4" />
                      {job.salary_scale}
                    </div>
                  )}
                  {job.contact && (
                    <div className="text-sm">
                      <strong>Contact:</strong> {job.contact}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Posted: {new Date(job.created_at).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
      
      <Navigation />
    </div>
  );
};

export default Jobs;
