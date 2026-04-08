import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Search, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import JobSeekerContactModal from "@/components/jobs/JobSeekerContactModal";
import JobSeekerCard from "@/components/jobs/JobSeekerCard";

const LOCATIONS = ["Kampala", "Wakiso", "Mukono", "Jinja", "Entebbe", "Mbarara", "Gulu", "Lira", "Mbale", "Other"];
const EXPERIENCE_LEVELS = [
  { value: "0-2", label: "0-2 years" },
  { value: "3-5", label: "3-5 years" },
  { value: "6-10", label: "6-10 years" },
  { value: "10+", label: "10+ years" }
];

const JobSeekers = () => {
  const navigate = useNavigate();
  const [jobSeekers, setJobSeekers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [selectedExperience, setSelectedExperience] = useState<string>("all");
  const [selectedSkill, setSelectedSkill] = useState<string>("all");
  const [selectedJobSeeker, setSelectedJobSeeker] = useState<any>(null);
  const [allSkills, setAllSkills] = useState<string[]>([]);

  useEffect(() => {
    fetchJobSeekers();
  }, []);

  const fetchJobSeekers = async () => {
    try {
      const { data: seekersData, error } = await supabase
        .from("job_seeker_profiles")
        .select("*")
        .eq("is_visible", true)
        .order("updated_at", { ascending: false });

      if (error) throw error;

      const userIds = (seekersData || []).map(s => s.user_id).filter(Boolean);
      let profilesById: Record<string, any> = {};
      
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, avatar_url, email, bio")
          .in("id", userIds);
        profilesById = (profilesData || []).reduce((acc: Record<string, any>, p: any) => {
          acc[p.id] = p;
          return acc;
        }, {});
      }

      const seekersWithProfiles = (seekersData || []).map(s => ({
        ...s,
        profile: profilesById[s.user_id] || null
      }));

      setJobSeekers(seekersWithProfiles);

      // Extract all unique skills
      const skills = new Set<string>();
      seekersWithProfiles.forEach(s => {
        s.skills?.forEach((skill: string) => skills.add(skill));
        s.teaching_subjects?.forEach((subject: string) => skills.add(subject));
      });
      setAllSkills(Array.from(skills).sort());
    } catch (error) {
      console.error("Error fetching job seekers:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredJobSeekers = jobSeekers.filter(seeker => {
    const matchesSearch = 
      seeker.profile?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      seeker.profile?.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      seeker.job_title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      seeker.bio?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      seeker.skills?.some((s: string) => s.toLowerCase().includes(searchQuery.toLowerCase())) ||
      seeker.teaching_subjects?.some((s: string) => s.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesLocation = selectedLocation === "all" || 
      seeker.preferred_location?.includes(selectedLocation);

    const matchesExperience = selectedExperience === "all" || (() => {
      const years = seeker.experience_years || 0;
      switch (selectedExperience) {
        case "0-2": return years <= 2;
        case "3-5": return years >= 3 && years <= 5;
        case "6-10": return years >= 6 && years <= 10;
        case "10+": return years > 10;
        default: return true;
      }
    })();

    const matchesSkill = selectedSkill === "all" ||
      seeker.skills?.includes(selectedSkill) ||
      seeker.teaching_subjects?.includes(selectedSkill);

    return matchesSearch && matchesLocation && matchesExperience && matchesSkill;
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-2 sm:p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <Link to="/jobs">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-7 w-7 sm:h-8 sm:w-8 p-0">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-6 w-6 sm:h-7 sm:w-7 bg-white rounded-full border border-muted shadow-sm shrink-0" />
            <h1 className="font-bold text-white drop-shadow-sm text-sm sm:text-base truncate">Job Seekers</h1>
          </div>
          <NotificationBell />
        </div>
      </header>

      <main className="container mx-auto p-3 pb-24 md:pb-6">
        <div className="mb-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search by name, skills, or job title..." 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="pl-9 h-10" 
            />
          </div>
          
          <div className="grid grid-cols-3 gap-2">
            <Select value={selectedLocation} onValueChange={setSelectedLocation}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                {LOCATIONS.map(loc => <SelectItem key={loc} value={loc}>{loc}</SelectItem>)}
              </SelectContent>
            </Select>
            
            <Select value={selectedExperience} onValueChange={setSelectedExperience}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Experience" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Experience</SelectItem>
                {EXPERIENCE_LEVELS.map(exp => <SelectItem key={exp.value} value={exp.value}>{exp.label}</SelectItem>)}
              </SelectContent>
            </Select>
            
            <Select value={selectedSkill} onValueChange={setSelectedSkill}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Skills" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Skills</SelectItem>
                {allSkills.map(skill => <SelectItem key={skill} value={skill}>{skill}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          
          <div className="text-xs sm:text-sm text-muted-foreground">
            {filteredJobSeekers.length} job seekers found
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading job seekers...</div>
        ) : filteredJobSeekers.length === 0 ? (
          <Card>
            <CardContent className="p-8 sm:p-12 text-center">
              <Users className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground text-sm">No job seekers found matching your criteria</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredJobSeekers.map((seeker) => (
              <Card key={seeker.id} className="shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-4">
                  <div className="flex gap-3">
                    <Avatar className="h-12 w-12 sm:h-14 sm:w-14 shrink-0">
                      <AvatarImage src={seeker.profile?.avatar_url} />
                      <AvatarFallback className="bg-primary/10 text-primary text-sm">
                        {seeker.profile?.first_name?.[0]}{seeker.profile?.last_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="flex-1 min-w-0 space-y-2">
                      <div>
                        <h3 className="font-medium text-sm sm:text-base line-clamp-1">
                          {seeker.profile?.first_name} {seeker.profile?.last_name}
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground line-clamp-1">
                          {seeker.job_title || "Job Seeker"}
                        </p>
                      </div>
                      
                      <div className="flex flex-wrap gap-1">
                        {seeker.teaching_subjects?.slice(0, 3).map((subject: string, idx: number) => (
                          <Badge key={idx} variant="secondary" className="text-xs">{subject}</Badge>
                        ))}
                        {seeker.skills?.slice(0, 2).map((skill: string, idx: number) => (
                          <Badge key={idx} variant="outline" className="text-xs">{skill}</Badge>
                        ))}
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-muted-foreground">
                        {seeker.preferred_location?.length > 0 && (
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            <span className="truncate max-w-[100px]">{seeker.preferred_location[0]}</span>
                          </div>
                        )}
                        {seeker.experience_years && (
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {seeker.experience_years} yrs
                          </div>
                        )}
                        {seeker.education_level && (
                          <div className="flex items-center gap-1">
                            <Briefcase className="h-3 w-3" />
                            <span className="truncate max-w-[80px]">{seeker.education_level}</span>
                          </div>
                        )}
                      </div>
                      
                      {seeker.bio && (
                        <p className="text-xs text-muted-foreground line-clamp-2">{seeker.bio}</p>
                      )}
                      
                      <div className="flex flex-wrap gap-2 pt-1">
                        {seeker.cv_url && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-xs"
                            onClick={() => window.open(seeker.cv_url, '_blank')}
                          >
                            <Download className="h-3 w-3 mr-1" />
                            CV
                          </Button>
                        )}
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-7 text-xs"
                          onClick={() => navigate(`/job-seeker/${seeker.user_id}`)}
                        >
                          <Eye className="h-3 w-3 mr-1" />
                          Profile
                        </Button>
                        <Button 
                          size="sm" 
                          className="h-7 text-xs"
                          onClick={() => setSelectedJobSeeker(seeker)}
                        >
                          <Phone className="h-3 w-3 mr-1" />
                          Contact
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {selectedJobSeeker && (
        <JobSeekerContactModal 
          isOpen={!!selectedJobSeeker} 
          onClose={() => setSelectedJobSeeker(null)} 
          jobSeeker={selectedJobSeeker} 
        />
      )}

      <Navigation />
    </div>
  );
};

export default JobSeekers;