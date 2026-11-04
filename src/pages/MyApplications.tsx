import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getR2OrSignedUrl } from "@/lib/r2";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Pencil } from "lucide-react";
import { ArrowLeft, Briefcase, Calendar as CalendarIcon, FileText, MessageSquare, Bookmark, MapPin, Clock, Download, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import JobsSubNav from "@/components/jobs/JobsSubNav";
import { formatDistanceToNow, startOfDay, endOfDay, startOfWeek, startOfMonth, subDays, isWithinInterval } from "date-fns";
import { toast } from "sonner";
import JobCard from "@/components/jobs/JobCard";
import JobDetailDialog from "@/components/jobs/JobDetailDialog";
import ContactModal from "@/components/jobs/ContactModal";
import { cn } from "@/lib/utils";
import { useJobApplications } from "@/hooks/useJobApplications";

const MyApplications = () => {
  const navigate = useNavigate();
  const { userId, appliedJobIds, checking, refresh: refreshApplications } = useJobApplications();
  const [applications, setApplications] = useState<any[]>([]);
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [savedFilter, setSavedFilter] = useState<"all" | "today" | "yesterday" | "week" | "month" | "custom">("all");
  const [customRange, setCustomRange] = useState<{ from?: Date; to?: Date }>({});
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [contactJob, setContactJob] = useState<any>(null);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/auth"); return; }

    try {
      const { data: appsData } = await supabase
        .from("job_applications")
        .select(`*, jobs (id, job_title, job_description, job_type, location, salary_min, salary_max, subject, requirements, responsibilities, application_deadline, thumbnail_url, user_id, created_at, category_id, job_categories(name))`)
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
        .select(`*, jobs (id, job_title, job_description, job_type, location, salary_min, salary_max, subject, application_deadline, user_id, created_at, category_id, job_categories(name))`)
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      const jobUserIds = [...new Set(savedData?.map(s => s.jobs?.user_id).filter(Boolean) || [])];
      const savedJobIds = (savedData || []).map(s => s.jobs?.id).filter(Boolean);
      const [profilesRes, appsCountRes] = await Promise.all([
        jobUserIds.length > 0
          ? supabase.from("profiles").select("id, first_name, last_name, school_or_workplace").in("id", jobUserIds)
          : Promise.resolve({ data: [] as any[] }),
        savedJobIds.length > 0
          ? supabase.from("job_applications").select("job_id").in("job_id", savedJobIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);
      const jobProfiles: Record<string, any> = (profilesRes.data || []).reduce((acc, p: any) => { acc[p.id] = p; return acc; }, {} as Record<string, any>);
      const countsByJob: Record<string, number> = {};
      (appsCountRes.data || []).forEach((a: any) => { countsByJob[a.job_id] = (countsByJob[a.job_id] || 0) + 1; });
      setSavedJobs((savedData || []).map(saved => ({
        ...saved,
        jobs: saved.jobs ? {
          ...saved.jobs,
          profiles: saved.jobs?.user_id ? jobProfiles[saved.jobs.user_id] : null,
          applicants_count: countsByJob[saved.jobs.id] || 0,
        } : null,
      })));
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

  const handleToggleSaveFromCard = async (jobId: string) => {
    const saved = savedJobs.find(s => s.jobs?.id === jobId);
    if (saved) await handleUnsaveJob(saved.id);
  };

  const filteredSavedJobs = useMemo(() => {
    if (savedFilter === "all") return savedJobs;
    const now = new Date();
    let range: { start: Date; end: Date } | null = null;
    if (savedFilter === "today") range = { start: startOfDay(now), end: endOfDay(now) };
    else if (savedFilter === "yesterday") {
      const y = subDays(now, 1);
      range = { start: startOfDay(y), end: endOfDay(y) };
    } else if (savedFilter === "week") range = { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfDay(now) };
    else if (savedFilter === "month") range = { start: startOfMonth(now), end: endOfDay(now) };
    else if (savedFilter === "custom" && customRange.from) {
      range = { start: startOfDay(customRange.from), end: endOfDay(customRange.to || customRange.from) };
    }
    if (!range) return savedJobs;
    return savedJobs.filter(s => {
      const d = s.created_at ? new Date(s.created_at) : null;
      return d && isWithinInterval(d, { start: range!.start, end: range!.end });
    });
  }, [savedJobs, savedFilter, customRange]);


  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = { 
      applied: "bg-blue-500", 
      pending: "bg-blue-500",
      "under review": "bg-yellow-500", 
      shortlisted: "bg-purple-500", 
      interview: "bg-indigo-500", 
      hired: "bg-green-500",
      accepted: "bg-green-500", 
      rejected: "bg-red-500" 
    };
    return colors[status?.toLowerCase()] || "bg-gray-500";
  };

  const EDIT_FIELDS = ["full_name", "email", "phone", "location", "years_experience", "expected_salary", "skills", "cover_letter"] as const;
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const handleViewApplication = (app: any) => {
    setSelectedApp(app);
    setEditing(false);
    setEditForm(Object.fromEntries(EDIT_FIELDS.map(f => [f, app[f] ?? ""])));
    setViewDialogOpen(true);
  };

  const handleSaveApplication = async () => {
    if (!selectedApp || savingEdit) return;
    const updates: Record<string, string | null> = {};
    EDIT_FIELDS.forEach(f => { updates[f] = editForm[f]?.trim() ? editForm[f].trim() : null; });
    if (!updates.full_name || !updates.email) { toast.error("Full name and email are required"); return; }
    setSavingEdit(true);
    const { data, error } = await supabase.from("job_applications").update(updates as any)
      .eq("id", selectedApp.id).eq("user_id", userId as string).select().maybeSingle();
    setSavingEdit(false);
    if (error || !data) { toast.error("Could not save your changes"); return; }
    const merged = { ...selectedApp, ...data, jobs: selectedApp.jobs };
    setSelectedApp(merged);
    setApplications(prev => prev.map(a => a.id === merged.id ? merged : a));
    setEditing(false);
    toast.success("Application updated");
  };

  const handleDownloadCV = async (cvUrl: string) => {
    try {
      if (/^https?:\/\//i.test(cvUrl)) { window.open(cvUrl, '_blank'); return; }
      const url = await getR2OrSignedUrl('applications-cv', cvUrl, 3600);
      window.open(url, '_blank');
    } catch (error) {
      toast.error("Failed to download CV");
    }
  };

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2"><ArrowLeft className="h-4 w-4" /></Button>
            <h1 className="font-bold text-white text-base">My Applications</h1>
            <JobsSubNav className="ml-2" />
          </div>
          <NotificationBell className="lg:hidden" />
        </div>
      </header>

      <main className="container mx-auto p-4">
        <Tabs defaultValue="applications" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="applications" className="text-xs"><FileText className="h-3 w-3 mr-1" />Applications ({applications.length})</TabsTrigger>
            <TabsTrigger value="saved" className="text-xs"><Bookmark className="h-3 w-3 mr-1" />Saved ({savedJobs.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="applications" className="space-y-3">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-24 w-full rounded-md bg-muted animate-pulse" />
                ))}
              </div>
            ) : applications.length === 0 ? (
              <Card><CardContent className="p-12 text-center"><FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" /><p className="text-muted-foreground">You haven't applied to any jobs yet</p><Button onClick={() => navigate("/jobs")} className="mt-4">Browse Jobs</Button></CardContent></Card>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {applications.map((app) => {
                  const p = app.jobs?.profiles;
                  const poster = [`${p?.first_name || ""} ${p?.last_name || ""}`.trim(), p?.school_or_workplace].filter(Boolean).join(" • ");
                  return (
                    <Card key={app.id} className="rounded-2xl shadow-sm">
                      <CardContent className="p-3 sm:p-4 flex flex-col sm:flex-row gap-3">
                        <div className="flex gap-3 flex-1 min-w-0">
                          <div className="w-24 h-20 sm:w-32 sm:h-24 shrink-0 rounded-lg overflow-hidden bg-muted flex items-center justify-center">
                            {app.jobs?.thumbnail_url
                              ? <img src={app.jobs.thumbnail_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                              : <Briefcase className="h-8 w-8 text-muted-foreground" />}
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <h3 className="font-bold text-sm sm:text-base text-foreground line-clamp-1">{app.jobs?.job_title}</h3>
                            {poster && <p className="text-xs sm:text-sm font-medium text-foreground/80 line-clamp-1">{poster}</p>}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                              {app.jobs?.location && <span className="flex items-center gap-1 min-w-0"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{app.jobs.location}</span></span>}
                              {app.jobs?.job_type && <span className="flex items-center gap-1 capitalize"><Briefcase className="h-3 w-3" />{String(app.jobs.job_type).replace("_", "-")}</span>}
                            </div>
                            {app.jobs?.job_description && <p className="text-xs text-muted-foreground line-clamp-1">{app.jobs.job_description}</p>}
                            <button type="button" onClick={() => app.jobs && setSelectedJob(app.jobs)} className="text-xs font-semibold text-primary underline underline-offset-2 hover:opacity-80">
                              View Job Details →
                            </button>
                          </div>
                        </div>
                        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 sm:border-l sm:pl-3 sm:w-40 shrink-0">
                          <div className="flex flex-col items-start sm:items-end gap-1">
                            <Badge className={`${getStatusColor(app.status)} text-white text-xs capitalize`}>{app.status}</Badge>
                            <span className="text-[11px] text-muted-foreground flex items-center gap-1"><CalendarIcon className="h-3 w-3" />Applied {formatDistanceToNow(new Date(app.applied_at), { addSuffix: true })}</span>
                          </div>
                          <Button variant="outline" size="sm" className="h-8 text-xs w-auto sm:w-full" onClick={() => handleViewApplication(app)}>
                            <Eye className="h-3 w-3 mr-1" />View Application
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="saved" className="space-y-3">
            {/* Filter bar */}
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { v: "all", l: "All" },
                { v: "today", l: "Today" },
                { v: "yesterday", l: "Yesterday" },
                { v: "week", l: "This Week" },
                { v: "month", l: "This Month" },
              ] as const).map(({ v, l }) => (
                <Button
                  key={v}
                  size="sm"
                  variant={savedFilter === v ? "default" : "outline"}
                  className="h-7 px-2.5 text-xs rounded-full"
                  onClick={() => setSavedFilter(v)}
                >
                  {l}
                </Button>
              ))}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    size="sm"
                    variant={savedFilter === "custom" ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs rounded-full"
                  >
                    <CalendarIcon className="h-3 w-3 mr-1" />
                    {savedFilter === "custom" && customRange.from
                      ? `${customRange.from.toLocaleDateString()}${customRange.to ? ` – ${customRange.to.toLocaleDateString()}` : ""}`
                      : "Custom"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-popover z-50" align="start">
                  <Calendar
                    mode="range"
                    selected={customRange as any}
                    onSelect={(r: any) => {
                      setCustomRange(r || {});
                      if (r?.from) setSavedFilter("custom");
                    }}
                    numberOfMonths={1}
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {filteredSavedJobs.length === 0 ? (
              <Card><CardContent className="p-12 text-center"><Bookmark className="h-12 w-12 mx-auto mb-4 text-muted-foreground" /><p className="text-muted-foreground">No saved jobs in this range</p><Button onClick={() => navigate("/jobs")} className="mt-4">Browse Jobs</Button></CardContent></Card>
            ) : (
              <div className="card-grid-stable grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredSavedJobs.map((saved) => saved.jobs && (
                  <JobCard
                    key={saved.id}
                    job={saved.jobs}
                    isSaved={true}
                    currentUserId={userId}
                    hasApplied={appliedJobIds.has(saved.jobs.id)}
                    checkingApplication={checking}
                    onSave={handleToggleSaveFromCard}
                    onView={setSelectedJob}
                    onApply={setSelectedJob}
                    onContact={setContactJob}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
      <Navigation />

      {selectedJob && (
        <JobDetailDialog
          job={selectedJob}
          isOpen={!!selectedJob}
          onClose={() => setSelectedJob(null)}
          onApply={() => { refreshApplications(); setSelectedJob(null); fetchData(); }}
        />
      )}
      {contactJob && (
        <ContactModal isOpen={!!contactJob} onClose={() => setContactJob(null)} job={contactJob} />
      )}

      {/* View Application Details Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-lg mx-auto max-h-[90vh] overflow-y-auto p-4">
          <DialogHeader>
            <DialogTitle className="text-base">Application Details</DialogTitle>
          </DialogHeader>
          {selectedApp && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-sm">{selectedApp.jobs?.job_title}</h3>
                  <p className="text-xs text-muted-foreground">{selectedApp.jobs?.profiles?.first_name} {selectedApp.jobs?.profiles?.last_name}</p>
                </div>
                <Badge className={`${getStatusColor(selectedApp.status)} text-white text-xs capitalize`}>{selectedApp.status}</Badge>
              </div>

              {editing ? (
                <div className="space-y-2">
                  {EDIT_FIELDS.map(f => (
                    <div key={f}>
                      <label className="text-xs text-muted-foreground capitalize">{f.replace(/_/g, " ")}</label>
                      {f === "cover_letter" || f === "skills" ? (
                        <Textarea value={editForm[f] || ""} onChange={e => setEditForm(s => ({ ...s, [f]: e.target.value }))} rows={f === "cover_letter" ? 6 : 3} className="text-xs" />
                      ) : (
                        <Input value={editForm[f] || ""} onChange={e => setEditForm(s => ({ ...s, [f]: e.target.value }))} className="h-9 text-xs" />
                      )}
                    </div>
                  ))}
                  <div className="flex justify-end gap-2 pt-1">
                    <Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={savingEdit}>Cancel</Button>
                    <Button size="sm" onClick={handleSaveApplication} disabled={savingEdit}>{savingEdit ? "Saving…" : "Save Changes"}</Button>
                  </div>
                </div>
              ) : (<>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="h-8 text-xs" onClick={() => setEditing(true)}><Pencil className="h-3 w-3 mr-1" />Edit Application</Button>
                {selectedApp.jobs?.user_id && (
                  <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleMessageEmployer(selectedApp.jobs.user_id)}><MessageSquare className="h-3 w-3 mr-1" />Message Employer</Button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {selectedApp.full_name && (
                  <div><p className="text-muted-foreground">Full Name</p><p className="font-medium">{selectedApp.full_name}</p></div>
                )}
                {selectedApp.email && (
                  <div><p className="text-muted-foreground">Email</p><p className="font-medium">{selectedApp.email}</p></div>
                )}
                {selectedApp.phone && (
                  <div><p className="text-muted-foreground">Phone</p><p className="font-medium">{selectedApp.phone}</p></div>
                )}
                {selectedApp.location && (
                  <div><p className="text-muted-foreground">Location</p><p className="font-medium">{selectedApp.location}</p></div>
                )}
                {selectedApp.years_experience && (
                  <div><p className="text-muted-foreground">Experience</p><p className="font-medium">{selectedApp.years_experience}</p></div>
                )}
                {selectedApp.expected_salary && (
                  <div><p className="text-muted-foreground">Expected Salary</p><p className="font-medium">UGX {selectedApp.expected_salary}/=</p></div>
                )}
              </div>

              {selectedApp.skills && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Skills</p>
                  <p className="text-xs">{selectedApp.skills}</p>
                </div>
              )}

              {selectedApp.cover_letter && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Cover Letter</p>
                  <div className="p-3 bg-muted rounded text-xs whitespace-pre-line max-h-32 overflow-y-auto">{selectedApp.cover_letter}</div>
                </div>
              )}

              {selectedApp.cv_url && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">CV</p>
                  <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleDownloadCV(selectedApp.cv_url)}>
                    <Download className="h-3 w-3 mr-1" />Download CV
                  </Button>
                </div>
              )}

              {selectedApp.employer_reply && (
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg">
                  <p className="text-xs font-medium text-primary mb-1">Employer Response</p>
                  <p className="text-xs">{selectedApp.employer_reply}</p>
                </div>
              )}

              <div className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Applied {formatDistanceToNow(new Date(selectedApp.applied_at), { addSuffix: true })}
              </div>
              </>)}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MyApplications;
