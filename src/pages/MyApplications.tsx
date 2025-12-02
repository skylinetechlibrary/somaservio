import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Briefcase, Calendar, FileText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { formatDistanceToNow } from "date-fns";

const MyApplications = () => {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("job_applications")
        .select(`
          *,
          jobs (
            id,
            job_title,
            job_description,
            location,
            salary_min,
            salary_max,
            job_categories(name),
            profiles(first_name, last_name, school_or_workplace)
          )
        `)
        .eq("user_id", session.user.id)
        .order("applied_at", { ascending: false });

      if (error) throw error;
      setApplications(data || []);
    } catch (error) {
      console.error("Error fetching applications:", error);
    } finally {
      setLoading(false);
    }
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
    return colors[status.toLowerCase()] || "bg-gray-500";
  };

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="font-bold text-white text-base">My Applications</h1>
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-3">
        {loading ? (
          <div className="text-center py-12">Loading applications...</div>
        ) : applications.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">You haven't applied to any jobs yet</p>
              <Button onClick={() => navigate("/jobs")} className="mt-4">
                Browse Jobs
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => (
              <Card key={app.id}>
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base mb-1 line-clamp-1">{app.jobs.job_title}</CardTitle>
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {app.jobs.profiles?.first_name} {app.jobs.profiles?.last_name}
                        {app.jobs.profiles?.school_or_workplace && ` • ${app.jobs.profiles.school_or_workplace}`}
                      </p>
                    </div>
                    <Badge className={`${getStatusColor(app.status)} text-white text-xs capitalize`}>
                      {app.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-2 space-y-2">
                  {app.jobs.job_categories && (
                    <Badge variant="outline" className="text-xs">{app.jobs.job_categories.name}</Badge>
                  )}
                  
                  <p className="text-sm text-muted-foreground line-clamp-2">{app.jobs.job_description}</p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      Applied {formatDistanceToNow(new Date(app.applied_at), { addSuffix: true })}
                    </div>
                    {app.jobs.location && (
                      <div className="flex items-center gap-1">
                        <Briefcase className="h-3 w-3" />
                        {app.jobs.location}
                      </div>
                    )}
                  </div>

                  {app.cover_letter && (
                    <div className="mt-2 p-2 bg-muted rounded text-xs">
                      <strong>Your cover letter:</strong>
                      <p className="mt-1 line-clamp-3">{app.cover_letter}</p>
                    </div>
                  )}

                  {app.recruiter_notes && (
                    <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-950/20 rounded text-xs">
                      <strong>Recruiter notes:</strong>
                      <p className="mt-1">{app.recruiter_notes}</p>
                    </div>
                  )}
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

export default MyApplications;