import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getR2OrSignedUrl } from "@/lib/r2";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Briefcase, Users, FileText, Download, MessageSquare, Eye, Send, MapPin, Clock, Star, X, CheckCircle, UserX, Calendar, Sparkles } from "lucide-react";
import AIJobMatcher from "@/components/jobs/AIJobMatcher";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import JobsSubNav from "@/components/jobs/JobsSubNav";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const EmployerDashboard = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<any[]>([]);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAI, setShowAI] = useState(false);
  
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

  useEffect(() => { fetchMyJobs(); }, []);
  useEffect(() => { if (selectedJob) fetchApplications(selectedJob); }, [selectedJob]);

  const fetchMyJobs = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/auth"); return; }

    try {
      const { data, error } = await supabase
        .from("jobs")
        .select("id, job_title, created_at")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setJobs(data || []);
      if (data && data.length > 0) setSelectedJob(data[0].id);
    } catch (error) { console.error("Error fetching jobs:", error); }
    finally { setLoading(false); }
  };

  const fetchApplications = async (jobId: string) => {
    try {
      const { data, error } = await supabase
        .from("job_applications")
        .select(`*, profiles:user_id (id, first_name, last_name, email, avatar_url)`)
        .eq("job_id", jobId)
        .order("applied_at", { ascending: false });

      if (error) throw error;
      setApplications(data || []);
    } catch (error) { console.error("Error fetching applications:", error); }
  };

  const updateApplicationStatus = async (applicationId: string, newStatus: string, reply?: string) => {
    try {
      const updateData: any = { status: newStatus, updated_at: new Date().toISOString() };
      if (reply) updateData.employer_reply = reply;

      const { error } = await supabase
        .from("job_applications")
        .update(updateData)
        .eq("id", applicationId);

      if (error) throw error;
      toast.success(`Application status updated to ${newStatus}`);
      if (selectedJob) fetchApplications(selectedJob);
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Failed to update status");
    }
  };

  const handleSendReply = async () => {
    if (!selectedApp || !replyMessage.trim()) {
      toast.error("Please enter a reply message");
      return;
    }

    const template = replyTemplates.find(t => t.id === selectedReplyTemplate);
    const newStatus = template?.status || selectedApp.status;

    await updateApplicationStatus(selectedApp.id, newStatus, replyMessage);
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
      applied: "bg-blue-500", pending: "bg-blue-500", "under review": "bg-yellow-500",
      shortlisted: "bg-purple-500", interview: "bg-indigo-500",
      hired: "bg-green-500", accepted: "bg-green-500", rejected: "bg-red-500",
    };
    return colors[status?.toLowerCase()] || "bg-gray-500";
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

  const openViewDetails = (app: any) => {
    setSelectedApp(app);
    setViewDetailsOpen(true);
    markViewed(app);
  };

  const openCoverLetter = (app: any) => {
    markViewed(app);
    setSelectedApp(app);
    setViewCoverLetterOpen(true);
  };

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="font-bold text-white text-base">Employer Dashboard</h1>
            <JobsSubNav className="ml-2" />
          </div>
          <NotificationBell className="lg:hidden" />
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <Card><CardContent className="p-4 flex items-center gap-3"><Briefcase className="h-8 w-8 text-primary" /><div><p className="text-2xl font-bold">{jobs.length}</p><p className="text-xs text-muted-foreground">Posted Jobs</p></div></CardContent></Card>
          <Card><CardContent className="p-4 flex items-center gap-3"><Users className="h-8 w-8 text-primary" /><div><p className="text-2xl font-bold">{applications.length}</p><p className="text-xs text-muted-foreground">Applications</p></div></CardContent></Card>
        </div>

        {/* Job Selector */}
        {jobs.length > 0 && (
          <Card>
            <CardHeader className="p-4 pb-2"><CardTitle className="text-sm">Select Job</CardTitle></CardHeader>
            <CardContent className="p-4 pt-0">
              <Select value={selectedJob || ""} onValueChange={setSelectedJob}>
                <SelectTrigger className="h-9"><SelectValue placeholder="Select a job" /></SelectTrigger>
                <SelectContent>{jobs.map(job => <SelectItem key={job.id} value={job.id}>{job.job_title}</SelectItem>)}</SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        {/* Applications */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 w-full rounded-md bg-muted animate-pulse" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <Card><CardContent className="p-12 text-center"><Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" /><p className="text-muted-foreground">You haven't posted any jobs yet</p><Button onClick={() => navigate("/jobs")} className="mt-4">Post a Job</Button></CardContent></Card>
        ) : applications.length === 0 ? (
          <Card><CardContent className="p-12 text-center"><Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" /><p className="text-muted-foreground">No applications yet for this job</p></CardContent></Card>
        ) : (
          <div className="space-y-3">
            <h3 className="font-semibold text-sm">Applications ({applications.length})</h3>
            {applications.map((app) => (
              <Card key={app.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{app.full_name || `${app.profiles?.first_name || ''} ${app.profiles?.last_name || ''}`}</p>
                      <p className="text-xs text-muted-foreground">{app.email || app.profiles?.email}</p>
                      {app.location && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="h-3 w-3" />{app.location}</p>}
                    </div>
                    <Badge className={`${getStatusColor(app.status)} text-white text-xs capitalize shrink-0`}>{app.status}</Badge>
                  </div>

                  {/* Quick Info */}
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    {app.years_experience && <span><strong>Experience:</strong> {app.years_experience}</span>}
                    {app.skills && <span className="truncate"><strong>Skills:</strong> {app.skills}</span>}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />Applied {formatDistanceToNow(new Date(app.applied_at), { addSuffix: true })}
                  </div>

                  {/* Status Update */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground shrink-0">Status:</span>
                    <Select value={app.status} onValueChange={(value) => updateApplicationStatus(app.id, value)}>
                      <SelectTrigger className="h-8 text-xs flex-1"><SelectValue /></SelectTrigger>
                      <SelectContent>{statusOptions.map(opt => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => openViewDetails(app)}>
                      <Eye className="h-3 w-3 mr-1" />View
                    </Button>
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleDownloadCV(app.cv_url)}>
                      <Download className="h-3 w-3 mr-1" />CV
                    </Button>
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => openCoverLetter(app)}>
                      <FileText className="h-3 w-3 mr-1" />Letter
                    </Button>
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => openReplyDialog(app)}>
                      <Send className="h-3 w-3 mr-1" />Reply
                    </Button>
                    <Button variant="outline" size="sm" className="h-8 text-xs text-green-600" onClick={() => updateApplicationStatus(app.id, 'shortlisted')}>
                      <Star className="h-3 w-3 mr-1" />Shortlist
                    </Button>
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleMessageApplicant(app.profiles?.id)}>
                      <MessageSquare className="h-3 w-3 mr-1" />Chat
                    </Button>
                  </div>

                  {/* Quick Actions Row */}
                  <div className="grid grid-cols-3 gap-2">
                    <Button size="sm" className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700" onClick={() => updateApplicationStatus(app.id, 'interview')}>
                      <Calendar className="h-3 w-3 mr-1" />Interview
                    </Button>
                    <Button size="sm" className="h-8 text-xs bg-green-600 hover:bg-green-700" onClick={() => updateApplicationStatus(app.id, 'hired')}>
                      <CheckCircle className="h-3 w-3 mr-1" />Hire
                    </Button>
                    <Button size="sm" className="h-8 text-xs bg-red-600 hover:bg-red-700" onClick={() => updateApplicationStatus(app.id, 'rejected')}>
                      <UserX className="h-3 w-3 mr-1" />Reject
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Navigation />

      {/* View Details Dialog */}
      <Dialog open={viewDetailsOpen} onOpenChange={setViewDetailsOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-lg mx-auto max-h-[90vh] overflow-y-auto p-4">
          <DialogHeader><DialogTitle className="text-base">Applicant Details</DialogTitle></DialogHeader>
          {selectedApp && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">{selectedApp.full_name || `${selectedApp.profiles?.first_name} ${selectedApp.profiles?.last_name}`}</h3>
                <Badge className={`${getStatusColor(selectedApp.status)} text-white text-xs capitalize`}>{selectedApp.status}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {selectedApp.email && <div><p className="text-muted-foreground">Email</p><p className="font-medium">{selectedApp.email}</p></div>}
                {selectedApp.phone && <div><p className="text-muted-foreground">Phone</p><p className="font-medium">{selectedApp.phone}</p></div>}
                {selectedApp.location && <div><p className="text-muted-foreground">Location</p><p className="font-medium">{selectedApp.location}</p></div>}
                {selectedApp.years_experience && <div><p className="text-muted-foreground">Experience</p><p className="font-medium">{selectedApp.years_experience}</p></div>}
                {selectedApp.expected_salary && <div><p className="text-muted-foreground">Expected Salary</p><p className="font-medium">UGX {selectedApp.expected_salary}/=</p></div>}
              </div>
              {selectedApp.skills && <div><p className="text-xs text-muted-foreground mb-1">Skills</p><p className="text-xs">{selectedApp.skills}</p></div>}
              {selectedApp.cover_letter && <div><p className="text-xs text-muted-foreground mb-1">Cover Letter</p><ScrollArea className="h-32"><div className="p-3 bg-muted rounded text-xs whitespace-pre-line">{selectedApp.cover_letter}</div></ScrollArea></div>}
              {selectedApp.cover_letter_url && !selectedApp.cover_letter && (
                <Button variant="outline" size="sm" className="h-8 text-xs w-full" onClick={() => handleDownloadCoverLetter(selectedApp.cover_letter_url)}>
                  <Download className="h-3 w-3 mr-2" />Download Cover Letter
                </Button>
              )}
              {selectedApp.cv_url && <Button variant="outline" size="sm" className="h-8 text-xs w-full" onClick={() => handleDownloadCV(selectedApp.cv_url)}><Download className="h-3 w-3 mr-2" />Download CV</Button>}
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
