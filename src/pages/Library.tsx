import { useNavigationState } from '@/hooks/useNavigationState';
import Seo from "@/components/seo/Seo";
import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import ResourceList from "@/components/library/ResourceList";
import UploadForm from "@/components/library/UploadForm";
import { CLASS_LEVELS_BY_EDUCATION, RESOURCE_TYPES, TERMS } from "@/lib/constants";
import type { ClassLevel, ResourceType, EducationLevel } from "@/lib/constants";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import { Link } from "react-router-dom";
import { ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import { supabase } from "@/integrations/supabase/client";
import LibraryDoor from "@/components/library/LibraryDoor";
import BookshelfSelector from "@/components/library/BookshelfSelector";
import { useCurricula, useMyCurriculumContext } from "@/hooks/useCurriculum";
import { useSyllabusSubjects, useSyllabusTopics } from "@/hooks/useSyllabus";
import { useLevelClasses } from "@/hooks/useLevelClasses";

import { useResourceTypeFilters } from "@/hooks/useResourceTypeFilters";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";
import { toast } from "sonner";


type LibraryPhase = "door" | "shelf" | "resources";

const LibraryPage = () => {
  // Never trust localStorage as source of truth — it can differ across devices
  // and cause the wrong shelf (e.g. university) to render for primary learners.
  // Always resolve the level from the signed-in user's profile, with a
  // fallback to their linked school (learner/teacher) when the profile is
  // missing a value. Cache is only used as a last-resort hint.
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const { countryId: myCountryId, curriculumId: myCurriculumId } = useMyCurriculumContext();
  const { curricula, defaultCurriculumId } = useCurricula(myCountryId, educationLevel);
  const [selectedCurriculum, setSelectedCurriculum] = useNavigationState<string | null>("pages/Library.tsx.selectedCurriculum", null);
  const [levelLoading, setLevelLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useNavigationState<ClassLevel | null>("pages/Library.tsx.selectedClass", null);
  const [selectedResourceType, setSelectedResourceType] = useNavigationState<ResourceType | null>("pages/Library.tsx.selectedResourceType", null);
  const [selectedSubject, setSelectedSubject] = useNavigationState<string | null>("pages/Library.tsx.selectedSubject", null);
  const [selectedTerm, setSelectedTerm] = useNavigationState<string | null>("pages/Library.tsx.selectedTerm", null);
  const [selectedTopic, setSelectedTopic] = useNavigationState<string | null>("pages/Library.tsx.selectedTopic", null);
  const [selectedPaperCategory, setSelectedPaperCategory] = useNavigationState<string | null>("pages/Library.tsx.selectedPaperCategory", null);
  const [showUpload, setShowUpload] = useState(false);
  const [resourceCount, setResourceCount] = useState(0);
  const [phase, setPhase] = useNavigationState<LibraryPhase>("pages/Library.tsx.phase", "door");
  const isMobile = useIsMobile();
  const { requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();

  // Deep-link: /library?upload=1 opens the upload form directly.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("upload") === "1") {
      setPhase("resources");
      setShowUpload(true);
    }
  }, []);


  useEffect(() => {
    let cancelled = false;
    const loadUserLevel = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          if (!cancelled) {
            // Fall back to any cached hint for anonymous browsing.
            const cached = (typeof window !== "undefined"
              ? (localStorage.getItem("soma_education_level") as EducationLevel | null)
              : null);
            setEducationLevel(cached);
            setLevelLoading(false);
          }
          return;
        }
        const uid = session.user.id;
        const { data: profile } = await supabase
          .from("profiles")
          .select("education_level")
          .eq("id", uid)
          .maybeSingle();
        let lvl = (profile?.education_level as EducationLevel | null) ?? null;

        // Fallback: derive from linked school (learner then teacher)
        if (!lvl) {
          const { data: learnerRow } = await supabase
            .from("school_learners")
            .select("schools:school_id(education_level)")
            .eq("auth_user_id", uid)
            .maybeSingle();
          lvl = ((learnerRow as any)?.schools?.education_level as EducationLevel | null) ?? null;

          if (!lvl) {
            const { data: teacherRow } = await supabase
              .from("school_teachers")
              .select("schools:school_id(education_level)")
              .eq("user_id", uid)
              .maybeSingle();
            lvl = ((teacherRow as any)?.schools?.education_level as EducationLevel | null) ?? null;
          }

          // Persist back to the profile so it's stable next time.
          if (lvl) {
            await supabase.from("profiles").update({ education_level: lvl } as any).eq("id", uid);
          }
        }

        if (cancelled) return;
        if (lvl) {
          setEducationLevel(lvl);
          try { localStorage.setItem("soma_education_level", lvl); } catch {}
        } else {
          // No stored level — clear stale cache so we never render wrong shelf.
          try { localStorage.removeItem("soma_education_level"); } catch {}
        }
      } catch (e) {
        console.error("Error loading education level:", e);
      } finally {
        if (!cancelled) setLevelLoading(false);
      }
    };
    loadUserLevel();
    return () => { cancelled = true; };
  }, []);

  // Subjects come strictly from the admin-managed syllabus for the selected class.
  // No class selected → no subjects shown (prevents cross-class mixing).
  const { subjects: syllabusSubjects, loading: loadingSubjects } = useSyllabusSubjects(selectedClass || undefined);
  const availableSubjects = useMemo(
    () => (selectedClass ? Array.from(new Set(syllabusSubjects.map(s => s.name))) : []),
    [selectedClass, syllabusSubjects],
  );

  // Syllabus-driven topic filter (for video_lessons)
  const showTopicFilter = selectedResourceType === "video_lessons";
  const matchedSubjectId = useMemo(() => {
    if (!selectedSubject) return undefined;
    return syllabusSubjects.find(s => s.name === selectedSubject)?.id;
  }, [selectedSubject, syllabusSubjects]);
  const { topics: syllabusTopics } = useSyllabusTopics(
    matchedSubjectId,
    selectedTerm || undefined,
    undefined
  );

  // Viewer's curriculum: explicit choice > profile preference > admin default.
  const activeCurriculumId =
    (selectedCurriculum && curricula.some((c) => c.id === selectedCurriculum) ? selectedCurriculum : null) ??
    (myCurriculumId && curricula.some((c) => c.id === myCurriculumId) ? myCurriculumId : null) ??
    (defaultCurriculumId && curricula.some((c) => c.id === defaultCurriculumId) ? defaultCurriculumId : null) ??
    curricula[0]?.id ?? null;

  // Classes come from the admin-managed curriculum configuration so newly
  // added education levels always show their classes.
  const { classes: levelClasses } = useLevelClasses(activeCurriculumId, educationLevel);


  const handleDoorOpen = () => {
    setPhase("shelf");
  };

  const handleClassSelect = (cls: ClassLevel | string) => {
    // Virtual tiles from the shelf: "__type_<resource_type>__"
    if (typeof cls === "string" && cls.startsWith("__type_")) {
      const rt = cls.replace("__type_", "").replace(/__$/, "") as ResourceType;
      setSelectedClass(null);
      setSelectedResourceType(rt);
      setSelectedSubject(null);
      setSelectedTerm(null);
      setSelectedTopic(null);
      setPhase("resources");
      return;
    }
    setSelectedClass(cls as ClassLevel);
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
    setSelectedTopic(null);
    setPhase("shelf");
  };

  const handleBackToDoor = () => {
    setPhase("door");
  };


  const handleResourceTypeChange = (val: string) => {
    setSelectedResourceType(val === "all" ? null : val as ResourceType);
    setSelectedTopic(null);
    setSelectedPaperCategory(null);
  };


  const handleSubjectChange = (val: string) => {
    setSelectedSubject(val === "all" ? null : val);
    setSelectedTopic(null);
  };

  const handleTermChange = (val: string) => {
    setSelectedTerm(val === "all" ? null : val);
    setSelectedTopic(null);
  };

  const handleTopicChange = (val: string) => {
    setSelectedTopic(val === "all" ? null : val);
  };

  // Past-paper sub-category options (must be before any conditional returns to keep hook order stable)
  const { options: paperCategoryOptions } = useResourceTypeFilters(
    selectedResourceType === 'past_papers' ? 'past_papers' : null,
    'paper_category',
    selectedClass ? [selectedClass] : null,
  );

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
      <div className="relative min-h-screen bg-background pb-20 overflow-hidden">
        <LibraryDoor onOpen={handleDoorOpen} />
        <Navigation />
      </div>
    );
  }

  // Shelf phase — wait for the stored level so we never flash the wrong shelf.
  if (phase === "shelf") {
    if (levelLoading && !educationLevel) {
      return (
        <div className="min-h-screen bg-background pb-20 flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Loading your library…</p>
          <Navigation />
        </div>
      );
    }
    if (!educationLevel) {
      // The signed-in user's profile is the single source of truth. If it is
      // still incomplete, the global one-time setup dialog handles it — we
      // never ask the user to "set my level" here.
      return (
        <div className="min-h-screen bg-background pb-20 flex flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-sm text-muted-foreground">Preparing your library…</p>
          <Navigation />
        </div>
      );
    }
    return (
      <div className="bg-background">
        <BookshelfSelector
          educationLevel={educationLevel}
          classes={levelClasses}
          onSelectClass={handleClassSelect}
          onBack={handleBackToDoor}
        />

        <Navigation />
      </div>
    );
  }

  // Resources phase (preserves existing logic)
  const allClasses = levelClasses;
  const selectedResourceTypeName = selectedResourceType
    ? RESOURCE_TYPES.find(r => r.id === selectedResourceType)?.name
    : null;
  const selectedClassShort = selectedClass
    ? allClasses.find(c => c.id === selectedClass)?.shortName || null
    : null;
  const selectedClassName = selectedClass
    ? allClasses.find(c => c.id === selectedClass)?.name || selectedClass
    : (selectedResourceTypeName || "Library");


  const unebClasses = ['primary_seven', 'senior_four', 'senior_six'];
  const showUneb = selectedClass ? unebClasses.includes(selectedClass) : false;
  const filteredResourceTypes = RESOURCE_TYPES.filter(rt => {
    if (rt.id === 'uneb_reports' || rt.id === 'uneb_timetables') return showUneb;
    return true;
  });




  const handleClassFilterChange = (val: string) => {
    setSelectedClass(val === "all" ? null : (val as ClassLevel));
    setSelectedSubject(null);
    setSelectedTopic(null);
    setSelectedPaperCategory(null);
  };


  return (
    <div className="min-h-screen bg-background">
      {approvalDialog}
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
                {selectedClassShort ? (<><span className="sm:hidden">{selectedClassShort}</span><span className="hidden sm:inline">{selectedClassName}</span></>) : selectedClassName}
              </h1>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button
                onClick={() => { if (requireApproval()) setShowUpload(true); }}
                variant="secondary"
                size="sm"
                className="h-8 lg:h-9 lg:px-4"
              >
                <Upload className="h-4 w-4 lg:mr-2 mr-1" />
                <span className="hidden sm:inline">Upload Resource</span>
                <span className="sm:hidden">Upload</span>
              </Button>
              <ShellHeaderActions />
            </div>
          </div>
        </div>
      </header>

      {/* Inline Filter Bar */}
      <div className="sticky top-0 z-50 bg-card border-b border-border shadow-sm">
        <div className="container mx-auto px-2 py-2 max-w-6xl">
          <div className="flex items-center gap-1.5 lg:gap-2 overflow-x-auto lg:overflow-visible lg:flex-wrap pb-1 scrollbar-none">
            {/* Class filter — shown when entering via a resource-type shelf (no class selected) */}
            {!selectedClass && allClasses.length > 0 && (
              <Select value={selectedClass || "all"} onValueChange={handleClassFilterChange}>
                <SelectTrigger className="h-8 text-xs min-w-[90px] w-auto flex-shrink-0">
                  <SelectValue placeholder="Class" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-[60]">
                  <SelectItem value="all" className="text-xs">All Classes</SelectItem>
                  {allClasses.map((c: any) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.shortName ? (<><span className="sm:hidden">{c.shortName}</span><span className="hidden sm:inline">{c.name}</span></>) : c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Curriculum — admin-configured for the learner's country + level */}
            {curricula.length > 1 && (
              <Select
                value={activeCurriculumId || ""}
                onValueChange={(v) => setSelectedCurriculum(v)}
              >
                <SelectTrigger className="h-8 text-xs min-w-[110px] w-auto flex-shrink-0">
                  <SelectValue placeholder="Curriculum" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-[60]">
                  {curricula.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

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

            {/* Subject — only subjects assigned (via syllabus) to the selected class */}
            <Select
              value={selectedSubject || "all"}
              onValueChange={handleSubjectChange}
              disabled={!selectedClass || loadingSubjects}
            >
              <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
                <SelectValue placeholder={!selectedClass ? "Pick class" : (loadingSubjects ? "Loading…" : "Subject")} />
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

            {/* Topic - shown when video_lessons selected */}
            {showTopicFilter && (
              <Select
                value={selectedTopic || "all"}
                onValueChange={handleTopicChange}
                disabled={!selectedSubject || syllabusTopics.length === 0}
              >
                <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
                  <SelectValue placeholder="Topic" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-[60]">
                  <SelectItem value="all" className="text-xs">All Topics</SelectItem>
                  {syllabusTopics.map((t) => (
                    <SelectItem key={t.id} value={t.name} className="text-xs">
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Paper Category - shown when past_papers selected */}
            {selectedResourceType === 'past_papers' && paperCategoryOptions.length > 0 && (
              <Select
                value={selectedPaperCategory || "all"}
                onValueChange={(v) => setSelectedPaperCategory(v === "all" ? null : v)}
              >
                <SelectTrigger className="h-8 text-xs min-w-[110px] w-auto flex-shrink-0">
                  <SelectValue placeholder="Paper Type" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-[60]">
                  <SelectItem value="all" className="text-xs">All Paper Types</SelectItem>
                  {paperCategoryOptions.map((o) => (
                    <SelectItem key={o.option_id} value={o.option_id} className="text-xs">
                      {o.option_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Desktop-only resource count, right-aligned */}
            <div className="hidden lg:flex items-center ml-auto pl-2">
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {resourceCount} resource{resourceCount === 1 ? '' : 's'} found
              </span>
            </div>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-24 md:pb-6 max-w-6xl">
        <ResourceList
          classLevel={selectedClass}
          resourceType={selectedResourceType}
          subject={selectedSubject}
          term={selectedTerm}
          topic={selectedTopic}
          paperCategory={selectedPaperCategory}
          searchQuery=""
          educationLevel={educationLevel}
          curriculumId={activeCurriculumId}
          onCountChange={setResourceCount}
          hideInlineHeader
        />
      </main>


      <Navigation />
    </div>
  );
};

const Library = () => (
  <>
    <Seo title="Educational Library — Notes, Past Papers & Schemes of Work" description="Download curriculum-aligned lesson notes, past papers, schemes of work and workbooks for every class level." path="/library" />
    <LibraryPage />
  </>
);

export default Library;
