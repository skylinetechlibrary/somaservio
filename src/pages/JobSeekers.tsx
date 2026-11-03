import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import JobsSubNav from "@/components/jobs/JobsSubNav";
import Seo from "@/components/seo/Seo";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Search, Users, UserCircle } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import JobSeekerContactModal from "@/components/jobs/JobSeekerContactModal";
import JobSeekerCard from "@/components/jobs/JobSeekerCard";
import { dedupeById } from "@/lib/stability";
import { useStableAsync } from "@/hooks/useStableAsync";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";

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
  const { run } = useStableAsync();

  const fetchJobSeekers = useCallback(async () => {
    await run(async (signal) => {
      const { data: seekersData, error } = await supabase
        .from("job_seeker_profiles")
        .select("*")
        .eq("is_visible", true)
        .order("updated_at", { ascending: false })
        .abortSignal(signal);

      if (error) throw error;

      const seekersList = dedupeById(seekersData || []);
      const userIds = seekersList.map(s => s.user_id).filter(Boolean);
      let profilesById: Record<string, any> = {};
      
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, avatar_url, email, bio")
          .in("id", userIds)
          .abortSignal(signal);
        profilesById = (profilesData || []).reduce((acc: Record<string, any>, p: any) => {
          acc[p.id] = p;
          return acc;
        }, {});
      }

      const seekersWithProfiles = seekersList.map(s => ({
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
    }, { key: "job-seekers:list", cancelPrevious: true }).catch((error) => {
      console.error("Error fetching job seekers:", error);
    }).finally(() => {
      setLoading(false);
    });
  }, [run]);

  useEffect(() => {
    fetchJobSeekers();
  }, [fetchJobSeekers]);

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
      <Seo title="Teacher & Education Job Seekers" description="Discover qualified teachers and education professionals looking for opportunities in schools." path="/job-seekers" />
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-2 sm:p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <ShellSidebarToggle />
            <Link to="/jobs">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-7 w-7 sm:h-8 sm:w-8 p-0">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-6 w-6 sm:h-7 sm:w-7 bg-white rounded-full border border-muted shadow-sm shrink-0" />
            <h1 className="font-bold text-white drop-shadow-sm text-sm sm:text-base truncate">Job Seekers</h1>
            <JobsSubNav className="ml-2" />
          </div>
          <div className="flex items-center gap-2">
            <Link to="/job-seeker-profile" className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white hover:bg-white/10 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap">
              <UserCircle className="h-4 w-4" />
              My Job Seek Profile
            </Link>
            <NotificationBell className="lg:hidden" />
            <ShellHeaderActions />
          </div>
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
          <JobSeekersPaged
            items={filteredJobSeekers}
            onNavigate={(uid) => navigate(`/job-seeker/${uid}`)}
            onContact={(s) => setSelectedJobSeeker(s)}
            resetKey={JSON.stringify({ searchQuery, selectedLocation, selectedExperience, selectedSkill })}
          />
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

interface JobSeekersPagedProps {
  items: any[];
  onNavigate: (userId: string) => void;
  onContact: (s: any) => void;
  resetKey: string;
}

const JobSeekersPaged = ({ items, onNavigate, onContact, resetKey }: JobSeekersPagedProps) => {
  const { page, setPage, totalPages, pageItems, total } = usePagination(items, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey,
  });
  return (
    <>
      <div className="card-grid-stable grid grid-cols-1 lg:grid-cols-2 gap-3">
        {pageItems.map((seeker) => (
          <JobSeekerCard
            key={seeker.id}
            seeker={seeker}
            onViewProfile={onNavigate}
            onContact={onContact}
          />
        ))}
      </div>
      <PaginationControls
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        totalItems={total}
        pageSize={PUBLIC_PAGE_SIZE}
      />
    </>
  );
};

export default JobSeekers;