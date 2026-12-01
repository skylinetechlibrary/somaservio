import { useNavigationState } from '@/hooks/useNavigationState';
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getR2OrSignedUrl } from "@/lib/r2";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Briefcase, Users, FileText, Download, MessageSquare, Eye, Send, MapPin, Clock, Star, X, CheckCircle, UserX, Calendar, Search, RotateCcw, Filter, Mail } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ShellHeaderActions, ShellSidebarToggle } from "@/components/layout/ShellNavSlots";
import "@/styles/employment-dashboard.css";
import { useNavigate } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreVertical } from "lucide-react";
import Navigation from "@/components/Navigation";
import JobsSubNav from "@/components/jobs/JobsSubNav";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useEmployerApplications } from "@/hooks/useEmployerApplications";

const EmployerDashboard = () => {
  const navigate = useNavigate();
  const { jobs, applications: allApplications, loading, error: loadError, userId, ready, refresh } = useEmployerApplications();
  const [selectedJob, setSelectedJob] = useNavigationState("pages/EmployerDashboard.tsx.selectedJob", "all");
  const applications = selectedJob === "all" ? allApplications : allApplications.filter(app => app.job_id === selectedJob);
  const [search, setSearch] = useNavigationState("pages/EmployerDashboard.tsx.search", "");
  const [statusFilter, setStatusFilter] = useNavigationState("pages/EmployerDashboard.tsx.statusFilter", "all");
  const visibleApplications = applications.filter(app =>
    (statusFilter === "all" || app.status === statusFilter) &&
    [app.full_name, app.email, app.skills].some(value => String(value ?? "").toLowerCase().includes(search.trim().toLowerCase()))
  );
  
  // Modal states
  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [viewCoverLetterOpen, setViewCoverLetterOpen] = useState(false);
  const [replyDialogOpen, setReplyDialogOpen] = useState(false);
  const [viewDetailsOpen, setViewDetailsOpen] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [selectedReplyTemplate, setSelectedReplyTemplate] = useState("");

  const replyTemplates = [
    { id: "shortlisted_office", text: "You are shortlisted. Please come to the office for further discussions.", status: "shortlisted" },
    { id: "shortlisted_call", text: "You are shortlisted. Expect a phone call from us soon.", status: "shortlisted" },
    { id: "interview", text: "You are invited for an interview. We will contact you with the details.", status: "interview" },
    { id: "review", text: "We are reviewing your application and will get back to you soon.", status: "under review" },
    { id: "hired", text: "Congratulations! We are pleased to inform you that you have been selected for this position.", status: "hired" },
    { id: "rejected", text: "Unfortunately, your application was not successful this time. We wish you all the best.", status: "rejected" },
  ];

  useEffect(() => {
    if (ready && !userId) navigate("/auth");
    setSelectedApp(null);
    setViewDetailsOpen(false);
    setViewCoverLetterOpen(false);
    setReplyDialogOpen(false);
    if (ready && !userId) setSelectedJob("all");
  }, [ready, userId, navigate]);

  const updateApplicationStatus = async (applicationId: string, newStatus: string, reply?: string) => {
    try {
      const updateData: any = { status: newStatus, updated_at: new Date().toISOString() };
      if (reply) updateData.employer_reply = reply;

      const { error } = await supabase
        .from("job_applications")
        .update(updateData)
        .eq("id", applicationId)
        .select("id")
        .single();

      if (error) throw error;
      toast.success(reply ? "Reply sent to applicant" : `Application status updated to ${newStatus}`);
      await refresh();
      return true;
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Failed to update status");
      return false;
    }
  };

  const handleSendReply = async () => {
    if (!selectedApp || !replyMessage.trim()) {
      toast.error("Please enter a reply message");
      return;
    }

    const template = replyTemplates.find(t => t.id === selectedReplyTemplate);
    const newStatus = template?.status || selectedApp.status;

    const sent = await updateApplicationStatus(selectedApp.id, newStatus, replyMessage.trim());
    if (!sent) return;
    setReplyDialogOpen(false);
    setReplyMessage("");
    setSelectedReplyTemplate("");
  };

  const handleMessageApplicant = async (applicantId: string) => {
    const { data: conversationId, error } = await supabase.rpc('get_or_create_conversation', { other_user_id: applicantId });
    if (error) { toast.error("Could not start conversation"); return; }
    navigate(`/messages?conversation=${conversationId}`);
  };

  const handleDownloadCV = async (cvUrl: string) => {
    if (!cvUrl) { toast.error("No CV uploaded"); return; }
    try {
      // If it's already a full URL (legacy job seeker profile CV), just open it.
      if (/^https?:\/\//i.test(cvUrl)) { window.open(cvUrl, '_blank'); return; }
      const url = await getR2OrSignedUrl('applications-cv', cvUrl, 3600);
      window.open(url, '_blank');
    } catch (error) {
      window.open(cvUrl, '_blank');
    }
  };

  const handleDownloadCoverLetter = async (coverLetterUrl: string) => {
    if (!coverLetterUrl) { toast.error("No cover letter file uploaded"); return; }
    try {
      if (/^https?:\/\//i.test(coverLetterUrl)) { window.open(coverLetterUrl, '_blank'); return; }
      const url = await getR2OrSignedUrl('applications-cover-letters', coverLetterUrl, 3600);
      window.open(url, '_blank');
    } catch (error) {
      toast.error("Could not download cover letter");
    }
  };


  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      applied: "employment-status", pending: "employment-status", "under review": "employment-status-review",
      shortlisted: "employment-status-shortlisted", interview: "employment-status-shortlisted",
      hired: "employment-status", accepted: "employment-status", rejected: "employment-status-rejected",
    };
    return colors[status?.toLowerCase()] || "employment-status";
  };

  const statusOptions = [
    { value: "applied", label: "Applied" },
    { value: "under review", label: "Under Review" },
    { value: "shortlisted", label: "Shortlisted" },
    { value: "interview", label: "Interview" },
    { value: "hired", label: "Hired" },
    { value: "rejected", label: "Rejected" },
  ];

  const openReplyDialog = (app: any) => {
    setSelectedApp(app);
    setReplyMessage("");
    setSelectedReplyTemplate("");
    setReplyDialogOpen(true);
  };

  const markViewed = (app: any) => {
    if (app?.id) (supabase.rpc as any)("mark_job_application_viewed", { _application_id: app.id }).then(() => {});
  };

  const [docUrls, setDocUrls] = useState<{ cv?: string; letter?: string }>({});
  const resolveDoc = async (bucket: Parameters<typeof getR2OrSignedUrl>[0], path?: string) => {
    if (!path) return undefined;
    if (/^https?:\/\//i.test(path)) return path;
    try { return await getR2OrSignedUrl(bucket, path, 3600); } catch { return undefined; }
  };
  const openViewDetails = (app: any) => {
    setSelectedApp(app);
    setDocUrls({});
    setViewDetailsOpen(true);
    markViewed(app);
    void Promise.all([resolveDoc('applications-cv', app.cv_url), resolveDoc('applications-cover-letters', app.cover_letter_url)])
      .then(([cv, letter]) => setDocUrls({ cv, letter }));
  };

  const openCoverLetter = (app: any) => {
    markViewed(app);
    setSelectedApp(app);
    setViewCoverLetterOpen(true);
  };

  return (
    <div className="employment-dashboard min-h-screen pb-24 lg:pb-5">
      <header className="employment-header sticky top-0 z-30 text-primary-foreground shadow-sm">
        <div className="flex min-w-0 items-center gap-2 px-3 py-3 sm:px-5">
          <ShellSidebarToggle />
          <Button variant="ghost" size="icon" aria-label="Back to Jobs" onClick={() => navigate("/jobs")} className="h-8 w-8 shrink-0 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
            <ArrowLeft />
          </Button>
          <Users className="hidden h-8 w-8 shrink-0 sm:block" />
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold leading-tight sm:text-xl">Employment Dashboard</h1>
            <p className="mt-1 hidden text-xs text-primary-foreground/90 sm:block">Manage and track job seekers and employment applications</p>
          </div>
          <ShellHeaderActions />
        </div>
        <div className="hidden justify-end px-5 pb-2 lg:flex"><JobsSubNav /></div>
      </header>

      <main className="w-full min-w-0 space-y-3 p-3 sm:space-y-4 sm:p-4 xl:p-5">
        <section aria-label="Employment statistics" className="employment-statistics grid grid-cols-4 gap-1.5 sm:gap-3">
          {[
            { label: "Posted Jobs", value: jobs.length, tone: "" },
            { label: "Applications", value: allApplications.length, tone: "employment-stat-green" },
            { label: "Shortlisted", value: allApplications.filter(app => app.status === "shortlisted").length, tone: "employment-stat-purple" },
            { label: "Hired", value: allApplications.filter(app => app.status === "hired" || app.status === "accepted").length, tone: "employment-stat-orange" },
          ].map(({ label, value, tone }) => (
            <div key={label} className={`employment-stat ${tone} flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg px-1 py-2 text-center sm:gap-2 sm:p-3`}>
              <div className="relative z-10 min-w-0"><p className="text-xl font-bold leading-none sm:text-3xl">{value}</p><p className="mt-1.5 whitespace-nowrap text-[9px] font-medium sm:text-xs">{label}</p></div>
            </div>
          ))}
        </section>

        {jobs.length > 0 && (
          <section aria-label="Application filters" className="employment-surface flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2.5 sm:p-3">
            <Label htmlFor="employment-job" className="shrink-0 text-xs font-bold">Select Job</Label>
            <Select value={selectedJob || ""} onValueChange={setSelectedJob}>
              <SelectTrigger id="employment-job" className="employment-neutral h-9 min-w-0 flex-1 text-xs sm:w-48 sm:flex-none"><Briefcase className="mr-2 h-4 w-4 shrink-0 text-primary" /><SelectValue placeholder="Select a job" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Jobs</SelectItem>{jobs.map(job => <SelectItem key={job.id} value={job.id}>{job.job_title}</SelectItem>)}</SelectContent>
            </Select>
            <div className="relative order-last w-full min-w-0 sm:order-none sm:flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input aria-label="Search applications" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, email or skills..." className="employment-neutral h-9 pl-9 text-xs" />
            </div>
            <Popover>
              <PopoverTrigger asChild><Button size="sm" className="employment-view h-9 px-3 text-xs"><Filter />Filter{statusFilter !== "all" && <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />}</Button></PopoverTrigger>
              <PopoverContent align="end" className="w-56 space-y-2"><Label className="text-xs">Application status</Label><Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{statusOptions.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></PopoverContent>
            </Popover>
            <Button variant="outline" size="sm" className="employment-neutral h-9 px-3 text-xs" onClick={() => { setSelectedJob("all"); setSearch(""); setStatusFilter("all"); }}><RotateCcw />Reset</Button>
          </section>
        )}

        {loading ? (
          <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 w-full animate-pulse rounded-lg bg-muted" />)}</div>
        ) : loadError ? (
          <div role="alert" className="space-y-2 py-6 text-center"><p className="text-destructive">Could not load your applications. Please try again.</p><Button variant="outline" onClick={() => { void refresh(); }}>Try Again</Button></div>
        ) : jobs.length === 0 ? (
          <div className="py-10 text-center"><Briefcase className="mx-auto mb-3 h-10 w-10 text-muted-foreground" /><p className="text-sm text-muted-foreground">You haven't posted any jobs yet</p><Button onClick={() => navigate("/jobs")} className="mt-3">Post a Job</Button></div>
        ) : visibleApplications.length === 0 ? (
          <div className="py-10 text-center"><Users className="mx-auto mb-3 h-10 w-10 text-muted-foreground" /><p className="text-sm text-muted-foreground">{applications.length ? "No applications match these filters" : "No applications yet for this job"}</p></div>
        ) : (
          <section aria-label="Applications" className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {visibleApplications.map(app => (
              <Card key={app.id} className="employment-surface min-w-0 rounded-lg">
                <CardContent className="flex min-w-0 gap-3 p-3 sm:p-4">
                  <div aria-hidden="true" className="employment-avatar flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold sm:h-14 sm:w-14">{(app.full_name || "Applicant").split(/\s+/).slice(0, 2).map((part: string) => part.charAt(0)).join("")}</div>
                  <div className="min-w-0 flex-1 border-l pl-3">
                    <h2 className="truncate text-base font-bold leading-tight">{app.full_name || "Applicant"}</h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-primary"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate" title={app.email}>{app.email}</span></p>
                    <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground"><Briefcase className="h-3.5 w-3.5 shrink-0" /><span className="truncate" title={app.jobs.job_title}>{app.jobs.job_title}</span></p>
                    {app.location && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{app.location}</span></p>}
                    {app.cover_letter && <p className="mt-1 text-xs text-muted-foreground"><span className="line-clamp-2">{app.cover_letter}</span><button type="button" className="font-semibold text-primary" onClick={() => openViewDetails(app)}>More</button></p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge className={`${getStatusColor(app.status)} max-w-full gap-1 border px-2 py-0.5 text-[11px] font-medium hover:bg-transparent`}><CheckCircle className="h-3.5 w-3.5 shrink-0" /><span className="truncate"><span className="capitalize">{app.status}</span> · {formatDistanceToNow(new Date(app.applied_at), { addSuffix: true })}</span></Badge>
                      <Select value={app.status} onValueChange={value => updateApplicationStatus(app.id, value)}>
                        <SelectTrigger aria-label={`Status for ${app.full_name || "Applicant"}`} className="employment-neutral h-7 w-32 text-[11px]"><SelectValue /></SelectTrigger>
                        <SelectContent>{statusOptions.map(opt => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-start gap-1 border-l pl-3">
                    <div className="flex w-20 flex-col gap-1.5">
                      <Button size="sm" className="employment-view h-8 gap-1 px-2 text-xs" onClick={() => openViewDetails(app)}><Eye />View</Button>
                      <Button variant="outline" size="sm" className="employment-neutral h-8 gap-1 px-2 text-xs" onClick={() => openReplyDialog(app)}><Send />Reply</Button>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="employment-neutral h-8 w-7" aria-label={`More actions for ${app.full_name || "Applicant"}`}><MoreVertical /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => updateApplicationStatus(app.id, 'shortlisted')}><Star className="mr-2 h-4 w-4" />Shortlist</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => updateApplicationStatus(app.id, 'interview')}><Calendar className="mr-2 h-4 w-4" />Interview</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => updateApplicationStatus(app.id, 'hired')}><CheckCircle className="mr-2 h-4 w-4" />Hire</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleMessageApplicant(app.user_id)}><MessageSquare className="mr-2 h-4 w-4" />Chat</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => updateApplicationStatus(app.id, 'rejected')}><X className="mr-2 h-4 w-4" />Reject</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardContent>
              </Card>
            ))}
            <div className="employment-surface rounded-lg border bg-card px-4 py-3 text-xs font-medium md:col-span-2">Showing {visibleApplications.length} of {applications.length} applications</div>
          </section>
        )}
      </main>

      <Navigation />

      {/* View Details Dialog */}
      <Dialog open={viewDetailsOpen} onOpenChange={setViewDetailsOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-2xl mx-auto max-h-[90vh] overflow-y-auto p-4">
          <DialogHeader><DialogTitle className="text-base">Applicant Details</DialogTitle></DialogHeader>
          {selectedApp && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">{selectedApp.full_name || `${selectedApp.profiles?.first_name} ${selectedApp.profiles?.last_name}`}</h3>
                <Badge className={`${getStatusColor(selectedApp.status)} text-xs capitalize`}>{selectedApp.status}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {selectedApp.email && <div><p className="text-muted-foreground">Email</p><p className="font-medium">{selectedApp.email}</p></div>}
                {selectedApp.phone && <div><p className="text-muted-foreground">Phone</p><p className="font-medium">{selectedApp.phone}</p></div>}
                {selectedApp.location && <div><p className="text-muted-foreground">Location</p><p className="font-medium">{selectedApp.location}</p></div>}
                {selectedApp.years_experience && <div><p className="text-muted-foreground">Experience</p><p className="font-medium">{selectedApp.years_experience}</p></div>}
                {selectedApp.expected_salary && <div><p className="text-muted-foreground">Expected Salary</p><p className="font-medium">UGX {selectedApp.expected_salary}/=</p></div>}
              </div>
              {selectedApp.skills && <div><p className="text-xs text-muted-foreground mb-1">Skills</p><p className="text-xs whitespace-pre-line">{selectedApp.skills}</p></div>}
              {selectedApp.cover_letter && <div><p className="text-xs text-muted-foreground mb-1">Cover Letter</p><ScrollArea className="h-32"><div className="p-3 bg-muted rounded text-xs whitespace-pre-line">{selectedApp.cover_letter}</div></ScrollArea></div>}
              {selectedApp.cover_letter_url && (
                <div><div className="mb-1 flex items-center justify-between"><p className="text-xs text-muted-foreground">Application Letter</p><Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleDownloadCoverLetter(selectedApp.cover_letter_url)}><Download className="h-3 w-3 mr-1" />Open</Button></div>
                  {docUrls.letter ? <iframe title="Application letter" src={docUrls.letter} className="h-80 w-full rounded border bg-muted" /> : <div className="h-20 animate-pulse rounded bg-muted" />}</div>
              )}
              {selectedApp.cv_url && (
                <div><div className="mb-1 flex items-center justify-between"><p className="text-xs text-muted-foreground">CV</p><Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleDownloadCV(selectedApp.cv_url)}><Download className="h-3 w-3 mr-1" />Open</Button></div>
                  {docUrls.cv ? <iframe title="CV" src={docUrls.cv} className="h-80 w-full rounded border bg-muted" /> : <div className="h-20 animate-pulse rounded bg-muted" />}</div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Cover Letter Dialog */}
      <Dialog open={viewCoverLetterOpen} onOpenChange={setViewCoverLetterOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-lg mx-auto max-h-[90vh] overflow-y-auto p-4">
          <DialogHeader><DialogTitle className="text-base">Cover Letter</DialogTitle></DialogHeader>
          {selectedApp && (
            <div className="space-y-3">
              <p className="text-sm font-medium">{selectedApp.full_name || `${selectedApp.profiles?.first_name} ${selectedApp.profiles?.last_name}`}</p>
              {selectedApp.cover_letter_url ? (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">Cover letter was uploaded as a file.</p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full h-9"
                    onClick={() => handleDownloadCoverLetter(selectedApp.cover_letter_url)}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download Cover Letter
                  </Button>
                </div>
              ) : (
                <ScrollArea className="h-64">
                  <div className="p-4 bg-muted rounded text-sm whitespace-pre-line">{selectedApp.cover_letter || "No cover letter provided."}</div>
                </ScrollArea>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reply Dialog */}
      <Dialog open={replyDialogOpen} onOpenChange={setReplyDialogOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-lg mx-auto max-h-[90vh] overflow-y-auto p-4">
          <DialogHeader><DialogTitle className="text-base">Reply to Applicant</DialogTitle></DialogHeader>
          {selectedApp && (
            <div className="space-y-4">
              <p className="text-sm">Replying to: <strong>{selectedApp.full_name || `${selectedApp.profiles?.first_name} ${selectedApp.profiles?.last_name}`}</strong></p>
              
              <div>
                <Label className="text-xs mb-2 block">Quick Reply Templates</Label>
                <RadioGroup value={selectedReplyTemplate} onValueChange={(value) => {
                  setSelectedReplyTemplate(value);
                  const template = replyTemplates.find(t => t.id === value);
                  if (template) setReplyMessage(template.text);
                }}>
                  {replyTemplates.map(template => (
                    <div key={template.id} className="flex items-start space-x-2 p-2 rounded hover:bg-muted">
                      <RadioGroupItem value={template.id} id={template.id} />
                      <Label htmlFor={template.id} className="text-xs cursor-pointer leading-relaxed">{template.text}</Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              <div>
                <Label className="text-xs mb-2 block">Custom Message</Label>
                <Textarea
                  placeholder="Or type your custom message here..."
                  value={replyMessage}
                  onChange={(e) => {
                    setReplyMessage(e.target.value);
                    setSelectedReplyTemplate("");
                  }}
                  rows={4}
                  className="text-sm"
                />
              </div>

              <div className="flex gap-2">
                <Button className="flex-1 h-10" onClick={handleSendReply} disabled={!replyMessage.trim()}>
                  <Send className="h-4 w-4 mr-2" />Send Reply
                </Button>
                <Button variant="outline" className="h-10" onClick={() => setReplyDialogOpen(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EmployerDashboard;
