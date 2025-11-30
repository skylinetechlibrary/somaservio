import { useState } from "react";
import { ArrowLeft, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import ResourceList from "@/components/library/ResourceList";
import UploadForm from "@/components/library/UploadForm";
import EducationLevelSelection from "@/components/library/EducationLevelSelection";
import ClassSelection from "@/components/library/ClassSelection";
import ResourceTypeSelection from "@/components/library/ResourceTypeSelection";
import SubjectSelection from "@/components/library/SubjectSelection";
import TermSelection from "@/components/library/TermSelection";
import { CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";
import type { ClassLevel, ResourceType, EducationLevel } from "@/lib/constants";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import { Link } from "react-router-dom";
import NotificationBell from "@/components/NotificationBell";

const Library = () => {
  const [step, setStep] = useState<'level' | 'class' | 'resourceType' | 'subject' | 'term' | 'resources'>('level');
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [selectedClass, setSelectedClass] = useState<ClassLevel | null>(null);
  const [selectedResourceType, setSelectedResourceType] = useState<ResourceType | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const isMobile = useIsMobile();

  const handleLevelSelect = (level: EducationLevel) => {
    setEducationLevel(level);
    setStep('class');
  };

  const handleClassSelect = (classLevel: ClassLevel) => {
    setSelectedClass(classLevel);
    setStep('resourceType');
  };

  const handleResourceTypeSelect = (resourceType: ResourceType) => {
    setSelectedResourceType(resourceType);
    setStep('subject');
  };

  const handleSubjectSelect = (subject: string) => {
    setSelectedSubject(subject);
    setStep('term');
  };

  const handleTermSelect = (term: string) => {
    setSelectedTerm(term);
    setStep('resources');
  };

  const handleBack = () => {
    if (step === 'resources') {
      setStep('term');
      setSelectedTerm(null);
    } else if (step === 'term') {
      setStep('subject');
      setSelectedSubject(null);
    } else if (step === 'subject') {
      setStep('resourceType');
      setSelectedResourceType(null);
    } else if (step === 'resourceType') {
      setStep('class');
      setSelectedClass(null);
    } else if (step === 'class') {
      setStep('level');
      setEducationLevel(null);
    }
  };

  if (showUpload) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg">
          <div className="container mx-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowUpload(false)}
                  className="text-white hover:bg-white/10"
                >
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
              {step !== 'level' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBack}
                  className="text-white hover:bg-white/10 h-8"
                >
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  {!isMobile && 'Back'}
                </Button>
              ) : (
                <Link to="/">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-white hover:bg-white/10 h-8"
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    {!isMobile && 'Home'}
                  </Button>
                </Link>
              )}
              <img src={somaLogo} alt="SOMA" className="h-6 w-6 flex-shrink-0 bg-white rounded-full border border-muted shadow-sm" />
              <h1 className={`font-bold truncate text-white drop-shadow-sm ${isMobile ? 'text-sm' : 'text-xl'}`}>
                {isMobile ? "Library" : "SOMA Library"}
              </h1>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <NotificationBell />
              <Button
                onClick={() => setShowUpload(true)}
                variant="secondary"
                size="sm"
                className="h-8"
              >
                <Upload className="h-4 w-4 mr-1" />
                {!isMobile && 'Upload'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-3 py-6 pb-24 md:pb-6">
        {step === 'level' && (
          <EducationLevelSelection onSelectLevel={handleLevelSelect} />
        )}

        {step === 'class' && educationLevel && (
          <ClassSelection 
            onSelectClass={handleClassSelect}
            educationLevel={educationLevel}
          />
        )}

        {step === 'resourceType' && selectedClass && (
          <ResourceTypeSelection 
            classLevel={selectedClass}
            onSelectResourceType={handleResourceTypeSelect}
          />
        )}

        {step === 'subject' && selectedClass && selectedResourceType && (
          <SubjectSelection
            classLevel={selectedClass}
            resourceType={selectedResourceType}
            onSelectSubject={handleSubjectSelect}
          />
        )}

        {step === 'term' && selectedClass && selectedResourceType && selectedSubject && (
          <TermSelection 
            classLevel={selectedClass}
            resourceType={selectedResourceType}
            subject={selectedSubject}
            onSelectTerm={handleTermSelect}
          />
        )}

        {step === 'resources' && (
          <ResourceList
            classLevel={selectedClass}
            resourceType={selectedResourceType}
            subject={selectedSubject}
            term={selectedTerm}
            searchQuery=""
          />
        )}
      </main>
      
      <Navigation />
    </div>
  );
};

export default Library;