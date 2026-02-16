import { useState, useEffect } from "react";
import { ArrowLeft, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import ResourceList from "@/components/library/ResourceList";
import UploadForm from "@/components/library/UploadForm";
import { CLASS_LEVELS_BY_EDUCATION, EDUCATION_LEVELS, RESOURCE_TYPES, TERMS, SUBJECTS_BY_CLASS } from "@/lib/constants";
import type { ClassLevel, ResourceType, EducationLevel } from "@/lib/constants";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import { Link } from "react-router-dom";
import NotificationBell from "@/components/NotificationBell";
import { supabase } from "@/integrations/supabase/client";

const Library = () => {
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [selectedClass, setSelectedClass] = useState<ClassLevel | null>(null);
  const [selectedResourceType, setSelectedResourceType] = useState<ResourceType | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const isMobile = useIsMobile();

  // Load user's education level from profile
  useEffect(() => {
    const loadUserLevel = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("education_level")
          .eq("id", session.user.id)
          .single();
        if (profile?.education_level) {
          setEducationLevel(profile.education_level as EducationLevel);
        }
      }
    };
    loadUserLevel();
  }, []);

  // Get available classes based on education level
  const availableClasses = educationLevel ? CLASS_LEVELS_BY_EDUCATION[educationLevel] : [];

  // Get available subjects based on selected class
  const availableSubjects = selectedClass && SUBJECTS_BY_CLASS[selectedClass]
    ? SUBJECTS_BY_CLASS[selectedClass]
    : [];

  // Reset dependent filters when parent changes
  const handleLevelChange = (val: string) => {
    setEducationLevel(val as EducationLevel);
    setSelectedClass(null);
    setSelectedSubject(null);
    setSelectedTerm(null);
  };

  const handleClassChange = (val: string) => {
    setSelectedClass(val === "all" ? null : val as ClassLevel);
    setSelectedSubject(null);
  };

  const handleResourceTypeChange = (val: string) => {
    setSelectedResourceType(val === "all" ? null : val as ResourceType);
  };

  const handleSubjectChange = (val: string) => {
    setSelectedSubject(val === "all" ? null : val);
  };

  const handleTermChange = (val: string) => {
    setSelectedTerm(val === "all" ? null : val);
  };

  if (showUpload) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg">
          <div className="container mx-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => setShowUpload(false)} className="text-white hover:bg-white/10">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <img src={somaLogo} alt="SOMA" className="h-6 w-6 bg-white rounded-full border border-muted shadow-sm" />
                <h1 className={`font-bold text-white drop-shadow-sm ${isMobile ? 'text-lg' : 'text-xl'}`}>Upload Resource</h1>
              </div>
            </div>
          </div>
        </header>
        <main className="container mx-auto p-6">
          <UploadForm onClose={() => setShowUpload(false)} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg">
        <div className="container mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Link to="/">
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8">
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  {!isMobile && 'Home'}
                </Button>
              </Link>
              <img src={somaLogo} alt="SOMA" className="h-6 w-6 flex-shrink-0 bg-white rounded-full border border-muted shadow-sm" />
              <h1 className={`font-bold truncate text-white drop-shadow-sm ${isMobile ? 'text-sm' : 'text-xl'}`}>
                {isMobile ? "Library" : "SOMA Library"}
              </h1>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <NotificationBell />
              <Button onClick={() => setShowUpload(true)} variant="secondary" size="sm" className="h-8">
                <Upload className="h-4 w-4 mr-1" />
                {!isMobile && 'Upload'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Inline Filter Bar */}
      <div className="sticky top-0 z-50 bg-card border-b border-border shadow-sm">
        <div className="container mx-auto px-2 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {/* Education Level - All */}
            <Select value={educationLevel || ""} onValueChange={handleLevelChange}>
              <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                {EDUCATION_LEVELS.map((level) => (
                  <SelectItem key={level.id} value={level.id} className="text-xs">
                    {level.name.split('/')[0]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Class */}
            <Select value={selectedClass || "all"} onValueChange={handleClassChange} disabled={!educationLevel}>
              <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Classes</SelectItem>
                {availableClasses.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id} className="text-xs">
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Resource Type */}
            <Select value={selectedResourceType || "all"} onValueChange={handleResourceTypeChange}>
              <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
                <SelectValue placeholder="Resource" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Resources</SelectItem>
                {RESOURCE_TYPES.map((rt) => (
                  <SelectItem key={rt.id} value={rt.id} className="text-xs">
                    {rt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Subject */}
            <Select value={selectedSubject || "all"} onValueChange={handleSubjectChange} disabled={!selectedClass}>
              <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
                <SelectValue placeholder="Subject" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Subjects</SelectItem>
                {availableSubjects.map((subj) => (
                  <SelectItem key={subj} value={subj} className="text-xs">
                    {subj}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Term */}
            <Select value={selectedTerm || "all"} onValueChange={handleTermChange}>
              <SelectTrigger className="h-8 text-xs min-w-[70px] w-auto flex-shrink-0">
                <SelectValue placeholder="Term" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Terms</SelectItem>
                {TERMS.map((t) => (
                  <SelectItem key={t.id} value={t.id} className="text-xs">
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-3 py-4 pb-24 md:pb-6">
        <ResourceList
          classLevel={selectedClass}
          resourceType={selectedResourceType}
          subject={selectedSubject}
          term={selectedTerm}
          searchQuery=""
          educationLevel={educationLevel}
        />
      </main>

      <Navigation />
    </div>
  );
};

export default Library;
