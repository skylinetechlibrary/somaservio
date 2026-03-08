import { useState, useEffect } from "react";
import { ArrowLeft, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import ResourceList from "@/components/library/ResourceList";
import UploadForm from "@/components/library/UploadForm";
import { CLASS_LEVELS_BY_EDUCATION, RESOURCE_TYPES, TERMS, SUBJECTS_BY_CLASS } from "@/lib/constants";
import type { ClassLevel, ResourceType, EducationLevel } from "@/lib/constants";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import { Link } from "react-router-dom";
import NotificationBell from "@/components/NotificationBell";
import { supabase } from "@/integrations/supabase/client";
import LibraryDoor from "@/components/library/LibraryDoor";
import BookshelfSelector from "@/components/library/BookshelfSelector";

type LibraryPhase = "door" | "shelf" | "resources";

const Library = () => {
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [selectedClass, setSelectedClass] = useState<ClassLevel | null>(null);
  const [selectedResourceType, setSelectedResourceType] = useState<ResourceType | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [phase, setPhase] = useState<LibraryPhase>("door");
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

  // Get available subjects based on selected class
  const availableSubjects = selectedClass && SUBJECTS_BY_CLASS[selectedClass]
    ? SUBJECTS_BY_CLASS[selectedClass]
    : [];

  const handleDoorOpen = () => {
    setPhase("shelf");
  };

  const handleClassSelect = (cls: ClassLevel) => {
    setSelectedClass(cls);
    setSelectedSubject(null);
    setSelectedTerm(null);
    setSelectedResourceType(null);
    setPhase("resources");
  };

  const handleBackToShelf = () => {
    setSelectedClass(null);
    setSelectedResourceType(null);
    setSelectedSubject(null);
    setSelectedTerm(null);
    setPhase("shelf");
  };

  const handleBackToDoor = () => {
    setPhase("door");
  };

  const handleLevelChange = (level: EducationLevel) => {
    setEducationLevel(level);
    setSelectedClass(null);
    setSelectedSubject(null);
    setSelectedTerm(null);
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

  // Upload view
  if (showUpload) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card border-b border-border p-4 shadow-lg">
          <div className="container mx-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => setShowUpload(false)} className="hover:bg-muted">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <img src={somaLogo} alt="SOMA" className="h-6 w-6 bg-card rounded-full border border-border shadow-sm" />
                <h1 className={`font-bold text-foreground ${isMobile ? 'text-lg' : 'text-xl'}`}>Upload Resource</h1>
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

  // Door phase
  if (phase === "door") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-950/50 via-background to-background">
        <LibraryDoor onOpen={handleDoorOpen} />
        <Navigation />
      </div>
    );
  }

  // Shelf phase
  if (phase === "shelf") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-950/40 via-background to-background">
        {/* Top bar */}
        <header className="bg-card/50 backdrop-blur-md border-b border-amber-900/20 p-3">
          <div className="container mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src={somaLogo} alt="SOMA" className="h-6 w-6 rounded-full border border-amber-600/30" />
              <h1 className="font-bold text-amber-100 text-sm">SOMA Library</h1>
            </div>
            <div className="flex items-center gap-2">
              <NotificationBell />
              <Button onClick={() => setShowUpload(true)} variant="secondary" size="sm" className="h-8">
                <Upload className="h-4 w-4 mr-1" />
                {!isMobile && 'Upload'}
              </Button>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-3 py-4 pb-24">
          {educationLevel ? (
            <BookshelfSelector
              educationLevel={educationLevel}
              onSelectClass={handleClassSelect}
              onBack={handleBackToDoor}
              onChangeLevel={handleLevelChange}
            />
          ) : (
            <div className="text-center py-16">
              <p className="text-muted-foreground">Loading your education level...</p>
            </div>
          )}
        </main>

        <Navigation />
      </div>
    );
  }

  // Resources phase (preserves existing logic)
  const allClasses = educationLevel ? CLASS_LEVELS_BY_EDUCATION[educationLevel] : [];
  const selectedClassName = selectedClass
    ? (allClasses as readonly { id: string; name: string; order: number }[]).find(c => c.id === selectedClass)?.name || selectedClass
    : "";

  const unebClasses = ['primary_seven', 'senior_four', 'senior_six'];
  const showUneb = selectedClass ? unebClasses.includes(selectedClass) : false;
  const filteredResourceTypes = RESOURCE_TYPES.filter(rt => {
    if (rt.id === 'uneb_reports' || rt.id === 'uneb_timetables') return showUneb;
    return true;
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border p-3 shadow-lg">
        <div className="container mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Button variant="ghost" size="sm" onClick={handleBackToShelf} className="hover:bg-muted h-8">
                <ArrowLeft className="h-4 w-4 mr-1" />
                {!isMobile && 'Shelf'}
              </Button>
              <img src={somaLogo} alt="SOMA" className="h-6 w-6 flex-shrink-0 bg-card rounded-full border border-border shadow-sm" />
              <h1 className={`font-bold truncate text-foreground ${isMobile ? 'text-sm' : 'text-xl'}`}>
                {selectedClassName}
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
            {/* Resource Type */}
            <Select value={selectedResourceType || "all"} onValueChange={handleResourceTypeChange}>
              <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
                <SelectValue placeholder="Resource" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Resources</SelectItem>
                {filteredResourceTypes.map((rt) => (
                  <SelectItem key={rt.id} value={rt.id} className="text-xs">
                    {rt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Subject */}
            <Select value={selectedSubject || "all"} onValueChange={handleSubjectChange}>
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
