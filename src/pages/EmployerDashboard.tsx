import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Briefcase, Users, FileText, Download, MessageSquare, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const EmployerDashboard = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<any[]>([]);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyJobs();
  }, []);

  useEffect(() => {
    if (selectedJob) {
      fetchApplications(selectedJob);
    }
  }, [selectedJob]);

  const fetchMyJobs = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("jobs")
        .select("id, job_title, created_at")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setJobs(data || []);
      if (data && data.length > 0) {
        setSelectedJob(data[0].id);
      }
    } catch (error) {
      console.error("Error fetching jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchApplications = async (jobId: string) => {
    try {
      const { data, error } = await supabase
        .from("job_applications")
        .select(`
          *,
          profiles:user_id (
            id,
            first_name,
            last_name,
            email,
            avatar_url
          ),
          job_seeker_profiles:user_id (
            cv_url,
            certificates_urls,
            bio,
            experience_years,
            education_level
          )
        `)
        .eq("job_id", jobId)
        .order("applied_at", { ascending: false });

      if (error) throw error;
      setApplications(data || []);
    } catch (error) {
      console.error("Error fetching applications:", error);
    }
  };

  const updateApplicationStatus = async (applicationId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from("job_applications")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", applicationId);

      if (error) throw error;
      toast.success(`Application status updated to ${newStatus}`);
      if (selectedJob) {
        fetchApplications(selectedJob);
      }
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Failed to update status");
    }
  };

  const handleMessageApplicant = async (applicantId: string) => {
    const { data: conversationId, error } = await supabase
      .rpc('get_or_create_conversation', { other_user_id: applicantId });

    if (error) {
      toast.error("Could not start conversation");
      return;
    }

    navigate(`/messages?conversation=${conversationId}`);
  };

  const handleDownloadCV = (cvUrl: string) => {
    if (cvUrl) {
      window.open(cvUrl, '_blank');
    } else {
      toast.error("No CV uploaded");
    }
  };

  const handleViewProfile = (userId: string) => {
    navigate(`/profile/${userId}`);
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      applied: "bg-blue-500",
      "under review": "bg-yellow-500",
      shortlisted: "bg-purple-500",
      interview: "bg-indigo-500",
      accepted: "bg-green-500",
      rejected: "bg-red-500",
    };
    return colors[status?.toLowerCase()] || "bg-gray-500";
  };

  const statusOptions = [
    { value: "applied", label: "Applied" },
    { value: "under review", label: "Under Review" },
    { value: "shortlisted", label: "Shortlisted" },
    { value: "interview", label: "Interview Scheduled" },
    { value: "accepted", label: "Accepted" },
    { value: "rejected", label: "Rejected" },
  ];

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="font-bold text-white text-base">Employer Dashboard</h1>
          </div>
          <NotificationBell />
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-4">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <Briefcase className="h-8 w-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{jobs.length}</p>
                <p className="text-xs text-muted-foreground">Posted Jobs</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <Users className="h-8 w-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{applications.length}</p>
                <p className="text-xs text-muted-foreground">Applications</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Job Selector */}
        {jobs.length > 0 && (
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm">Select Job</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <Select value={selectedJob || ""} onValueChange={setSelectedJob}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map(job => (
                    <SelectItem key={job.id} value={job.id}>
                      {job.job_title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        {/* Applications List */}
        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : jobs.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">You haven't posted any jobs yet</p>
              <Button onClick={() => navigate("/jobs")} className="mt-4">
                Post a Job
              </Button>
            </CardContent>
          </Card>
        ) : applications.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No applications yet for this job</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            <h3 className="font-semibold text-sm">Applications ({applications.length})</h3>
            {applications.map((app) => (
              <Card key={app.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">
                        {app.profiles?.first_name} {app.profiles?.last_name}
                      </p>
                      <p className="text-xs text-muted-foreground">{app.profiles?.email}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Applied {formatDistanceToNow(new Date(app.applied_at), { addSuffix: true })}
                      </p>
                    </div>
                    <Badge className={`${getStatusColor(app.status)} text-white text-xs capitalize`}>
                      {app.status}
                    </Badge>
                  </div>

                  {/* Applicant Info */}
                  {app.job_seeker_profiles && (
                    <div className="text-xs text-muted-foreground space-y-1 border-t pt-2">
                      {app.job_seeker_profiles.experience_years && (
                        <p>Experience: {app.job_seeker_profiles.experience_years} years</p>
                      )}
                      {app.job_seeker_profiles.education_level && (
                        <p>Education: {app.job_seeker_profiles.education_level}</p>
                      )}
                    </div>
                  )}

                  {app.cover_letter && (
                    <div className="text-xs bg-muted p-2 rounded">
                      <strong>Cover Letter:</strong>
                      <p className="line-clamp-2 mt-1">{app.cover_letter}</p>
                    </div>
                  )}

                  {/* Status Update */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Update Status:</span>
                    <Select 
                      value={app.status} 
                      onValueChange={(value) => updateApplicationStatus(app.id, value)}
                    >
                      <SelectTrigger className="h-8 text-xs flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions.map(opt => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2 pt-2 border-t">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => handleViewProfile(app.profiles?.id)}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      View Profile
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => handleDownloadCV(app.job_seeker_profiles?.cv_url)}
                    >
                      <Download className="h-3 w-3 mr-1" />
                      Download CV
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => handleMessageApplicant(app.profiles?.id)}
                    >
                      <MessageSquare className="h-3 w-3 mr-1" />
                      Message
                    </Button>
                  </div>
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

export default EmployerDashboard;
