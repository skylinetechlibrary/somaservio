import Seo from "@/components/seo/Seo";
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, MapPin, Briefcase, Clock, Download, Phone, Mail, GraduationCap, FileText, Award } from "lucide-react";
import Navigation from "@/components/Navigation";
import JobsSubNav from "@/components/jobs/JobsSubNav";
import NotificationBell from "@/components/NotificationBell";
import JobSeekerContactModal from "@/components/jobs/JobSeekerContactModal";

const JobSeekerPublicProfile = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [jobSeeker, setJobSeeker] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [contactModalOpen, setContactModalOpen] = useState(false);

  useEffect(() => {
    if (userId) fetchJobSeeker();
  }, [userId]);

  const fetchJobSeeker = async () => {
    try {
      const { data: seekerData, error } = await supabase
        .from("job_seeker_profiles")
        .select("*")
        .eq("user_id", userId)
        .eq("is_visible", true)
        .maybeSingle();

      if (error) throw error;
      if (!seekerData) {
        navigate("/job-seekers");
        return;
      }

      setJobSeeker(seekerData);

      const { data: profileData } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url")
        .eq("id", userId)
        .maybeSingle();

      setProfile(profileData);
    } catch (error) {
      console.error("Error fetching job seeker:", error);
      navigate("/job-seekers");
    } finally {
      setLoading(false);
    }
  };

  const getJobTypeLabel = (types: string[]) => {
    const labels: Record<string, string> = {
      full_time: "Full-time",
      part_time: "Part-time",
      remote: "Remote",
      contract: "Contract"
    };
    return types?.map(t => labels[t] || t) || [];
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 space-y-3">
        <div className="h-32 w-full rounded-md bg-muted animate-pulse" />
        <div className="h-6 w-1/2 rounded bg-muted animate-pulse" />
        <div className="h-40 w-full rounded-md bg-muted animate-pulse" />
      </div>
    );
  }

  if (!jobSeeker) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <Seo
        title={`${jobSeeker.full_name || "Job seeker"}${jobSeeker.profession ? ` — ${jobSeeker.profession}` : ""}`}
        description={jobSeeker.bio || "Education professional profile on SOMA KONNECT."}
        path={`/job-seeker/${jobSeeker.user_id || jobSeeker.id}`}
        image={jobSeeker.photo_url}
        type="profile"
      />
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-2 sm:p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate("/job-seekers")} 
              className="text-white hover:bg-white/10 h-7 w-7 sm:h-8 sm:w-8 p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="font-bold text-white drop-shadow-sm text-sm sm:text-base truncate">
              Job Seeker Profile
            </h1>
            <JobsSubNav className="ml-2" />
          </div>
          <NotificationBell className="lg:hidden" />
        </div>
      </header>

      <main className="container mx-auto p-3 sm:p-4 space-y-4">
        {/* Profile Header */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
              <Avatar className="h-20 w-20 sm:h-24 sm:w-24">
                <AvatarImage src={profile?.avatar_url} />
                <AvatarFallback className="bg-primary/10 text-primary text-xl sm:text-2xl">
                  {profile?.first_name?.[0]}{profile?.last_name?.[0]}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 text-center sm:text-left space-y-2">
                <h2 className="text-lg sm:text-xl font-bold">
                  {profile?.first_name} {profile?.last_name}
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground">
                  {jobSeeker.job_title || "Job Seeker"}
                </p>
                
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 text-xs sm:text-sm text-muted-foreground">
                  {jobSeeker.preferred_location?.length > 0 && (
                    <div className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {jobSeeker.preferred_location.join(", ")}
                    </div>
                  )}
                  {jobSeeker.experience_years && (
                    <div className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {jobSeeker.experience_years} years experience
                    </div>
                  )}
                </div>
                
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-2">
                  <Button size="sm" className="h-9" onClick={() => setContactModalOpen(true)}>
                    <Phone className="h-3.5 w-3.5 mr-1" />
                    Contact
                  </Button>
                  {jobSeeker.cv_url && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-9"
                      onClick={() => window.open(jobSeeker.cv_url, '_blank')}
                    >
                      <Download className="h-3.5 w-3.5 mr-1" />
                      Download CV
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* About */}
        {jobSeeker.bio && (
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="h-4 w-4" />
                About Me
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-sm text-muted-foreground whitespace-pre-line">{jobSeeker.bio}</p>
            </CardContent>
          </Card>
        )}

        {/* Education & Experience */}
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <GraduationCap className="h-4 w-4" />
              Education & Experience
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 space-y-3">
            {jobSeeker.education_level && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Education Level</span>
                <span className="font-medium">{jobSeeker.education_level}</span>
              </div>
            )}
            {jobSeeker.experience_years && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Years of Experience</span>
                <span className="font-medium">{jobSeeker.experience_years} years</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Skills */}
        {(jobSeeker.skills?.length > 0 || jobSeeker.teaching_subjects?.length > 0) && (
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Award className="h-4 w-4" />
                Skills & Subjects
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-3">
              {jobSeeker.teaching_subjects?.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Teaching Subjects</p>
                  <div className="flex flex-wrap gap-1.5">
                    {jobSeeker.teaching_subjects.map((subject: string, idx: number) => (
                      <Badge key={idx} variant="secondary" className="text-xs">{subject}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {jobSeeker.skills?.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {jobSeeker.skills.map((skill: string, idx: number) => (
                      <Badge key={idx} variant="outline" className="text-xs">{skill}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Preferred Class Levels */}
        {jobSeeker.preferred_levels?.length > 0 && (
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                Preferred Class Levels
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="flex flex-wrap gap-1.5">
                {jobSeeker.preferred_levels.map((level: string, idx: number) => (
                  <Badge key={idx} variant="outline" className="text-xs">{level}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Job Preferences */}
        {jobSeeker.preferred_job_type?.length > 0 && (
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm">Availability</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="flex flex-wrap gap-1.5">
                {getJobTypeLabel(jobSeeker.preferred_job_type).map((type, idx) => (
                  <Badge key={idx} className="text-xs">{type}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Salary Expectations */}
        {(jobSeeker.salary_expectation_min || jobSeeker.salary_expectation_max) && (
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm">Salary Expectations</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-sm">
                UGX {jobSeeker.salary_expectation_min?.toLocaleString() || "0"} - {jobSeeker.salary_expectation_max?.toLocaleString() || "0"}/=
              </p>
            </CardContent>
          </Card>
        )}
      </main>

      {contactModalOpen && (
        <JobSeekerContactModal 
          isOpen={contactModalOpen} 
          onClose={() => setContactModalOpen(false)} 
          jobSeeker={{ ...jobSeeker, profile }} 
        />
      )}

      <Navigation />
    </div>
  );
};

export default JobSeekerPublicProfile;