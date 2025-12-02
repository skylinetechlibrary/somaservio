import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Briefcase, Calendar, FileText, MessageSquare, Bookmark } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

const MyApplications = () => {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<any[]>([]);
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/auth"); return; }

    try {
      const { data: appsData } = await supabase
        .from("job_applications")
        .select(`*, jobs (id, job_title, job_description, location, salary_min, salary_max, user_id, job_categories(name))`)
        .eq("user_id", session.user.id)
        .order("applied_at", { ascending: false });

      const employerIds = [...new Set(appsData?.map(a => a.jobs?.user_id).filter(Boolean) || [])];
      let employerProfiles: Record<string, any> = {};
      if (employerIds.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("id, first_name, last_name, school_or_workplace").in("id", employerIds);
        employerProfiles = (profiles || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {} as Record<string, any>);
      }
      setApplications((appsData || []).map(app => ({ ...app, jobs: { ...app.jobs, profiles: app.jobs?.user_id ? employerProfiles[app.jobs.user_id] : null } })));

      const { data: savedData } = await supabase
        .from("saved_jobs")
        .select(`*, jobs (id, job_title, location, salary_min, salary_max, user_id, created_at, job_categories(name))`)
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      const jobUserIds = [...new Set(savedData?.map(s => s.jobs?.user_id).filter(Boolean) || [])];
      let jobProfiles: Record<string, any> = {};
      if (jobUserIds.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("id, first_name, last_name, school_or_workplace").in("id", jobUserIds);
        jobProfiles = (profiles || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {} as Record<string, any>);
      }
      setSavedJobs((savedData || []).map(saved => ({ ...saved, jobs: { ...saved.jobs, profiles: saved.jobs?.user_id ? jobProfiles[saved.jobs.user_id] : null } })));
    } catch (error) { console.error("Error fetching data:", error); }
    finally { setLoading(false); }
  };

  const handleMessageEmployer = async (employerId: string) => {
    const { data: conversationId, error } = await supabase.rpc('get_or_create_conversation', { other_user_id: employerId });
    if (error) { toast.error("Could not start conversation"); return; }
    navigate(`/messages?conversation=${conversationId}`);
  };

  const handleUnsaveJob = async (savedJobId: string) => {
    const { error } = await supabase.from("saved_jobs").delete().eq("id", savedJobId);
    if (!error) { setSavedJobs(prev => prev.filter(s => s.id !== savedJobId)); toast.success("Job removed from saved"); }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = { applied: "bg-blue-500", "under review": "bg-yellow-500", shortlisted: "bg-purple-500", interview: "bg-indigo-500", accepted: "bg-green-500", rejected: "bg-red-500" };
    return colors[status?.toLowerCase()] || "bg-gray-500";
  };

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2"><ArrowLeft className="h-4 w-4" /></Button>
            <h1 className="font-bold text-white text-base">My Applications</h1>
          </div>
          <NotificationBell />
        </div>
      </header>

      <main className="container mx-auto p-4">
        <Tabs defaultValue="applications" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="applications" className="text-xs"><FileText className="h-3 w-3 mr-1" />Applications ({applications.length})</TabsTrigger>
            <TabsTrigger value="saved" className="text-xs"><Bookmark className="h-3 w-3 mr-1" />Saved ({savedJobs.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="applications" className="space-y-3">
            {loading ? <div className="text-center py-12">Loading...</div> : applications.length === 0 ? (
              <Card><CardContent className="p-12 text-center"><FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" /><p className="text-muted-foreground">You haven't applied to any jobs yet</p><Button onClick={() => navigate("/jobs")} className="mt-4">Browse Jobs</Button></CardContent></Card>
            ) : applications.map((app) => (
              <Card key={app.id}>
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base mb-1 line-clamp-1">{app.jobs?.job_title}</CardTitle>
                      <p className="text-xs text-muted-foreground line-clamp-1">{app.jobs?.profiles?.first_name} {app.jobs?.profiles?.last_name}{app.jobs?.profiles?.school_or_workplace && ` • ${app.jobs.profiles.school_or_workplace}`}</p>
                    </div>
                    <Badge className={`${getStatusColor(app.status)} text-white text-xs capitalize`}>{app.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-2 space-y-2">
                  {app.jobs?.job_categories && <Badge variant="outline" className="text-xs">{app.jobs.job_categories.name}</Badge>}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1"><Calendar className="h-3 w-3" />Applied {formatDistanceToNow(new Date(app.applied_at), { addSuffix: true })}</div>
                    {app.jobs?.location && <div className="flex items-center gap-1"><Briefcase className="h-3 w-3" />{app.jobs.location}</div>}
                  </div>
                  {app.cover_letter && <div className="mt-2 p-2 bg-muted rounded text-xs"><strong>Your cover letter:</strong><p className="mt-1 line-clamp-2">{app.cover_letter}</p></div>}
                  {app.recruiter_notes && <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-950/20 rounded text-xs"><strong>Recruiter notes:</strong><p className="mt-1">{app.recruiter_notes}</p></div>}
                  {app.jobs?.user_id && <Button variant="outline" size="sm" className="mt-2 h-8 text-xs" onClick={() => handleMessageEmployer(app.jobs.user_id)}><MessageSquare className="h-3 w-3 mr-1" />Message Employer</Button>}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="saved" className="space-y-3">
            {savedJobs.length === 0 ? (
              <Card><CardContent className="p-12 text-center"><Bookmark className="h-12 w-12 mx-auto mb-4 text-muted-foreground" /><p className="text-muted-foreground">No saved jobs</p><Button onClick={() => navigate("/jobs")} className="mt-4">Browse Jobs</Button></CardContent></Card>
            ) : savedJobs.map((saved) => (
              <Card key={saved.id}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm line-clamp-1">{saved.jobs?.job_title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{saved.jobs?.profiles?.first_name} {saved.jobs?.profiles?.last_name}{saved.jobs?.profiles?.school_or_workplace && ` • ${saved.jobs.profiles.school_or_workplace}`}</p>
                    </div>
                    <Button variant="ghost" size="sm" className="h-8 text-xs text-destructive" onClick={() => handleUnsaveJob(saved.id)}>Remove</Button>
                  </div>
                  {saved.jobs?.job_categories && <Badge variant="outline" className="text-xs">{saved.jobs.job_categories.name}</Badge>}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {saved.jobs?.location && <span>{saved.jobs.location}</span>}
                    {saved.jobs?.salary_min && saved.jobs?.salary_max && <span>UGX {saved.jobs.salary_min.toLocaleString()} - {saved.jobs.salary_max.toLocaleString()}/=</span>}
                  </div>
                  <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => navigate("/jobs")}>View Job</Button>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </main>
      <Navigation />
    </div>
  );
};

export default MyApplications;
