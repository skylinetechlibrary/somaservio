import { useState } from "react";
import { ArrowLeft, BookOpen, Upload, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import ClassSelection from "@/components/library/ClassSelection";
import ResourceTypeSelection from "@/components/library/ResourceTypeSelection";
import SubjectSelection from "@/components/library/SubjectSelection";
import TermSelection from "@/components/library/TermSelection";
import ResourceList from "@/components/library/ResourceList";
import UploadForm from "@/components/library/UploadForm";
import { CLASS_LEVELS } from "@/lib/constants";
import type { ClassLevel, ResourceType } from "@/lib/constants";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import { Link } from "react-router-dom";

const Library = () => {
  const [selectedClass, setSelectedClass] = useState<ClassLevel | null>(null);
  const [selectedResourceType, setSelectedResourceType] = useState<ResourceType | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const isMobile = useIsMobile();

  const handleBack = () => {
    if (selectedTerm) {
      setSelectedTerm(null);
    } else if (selectedSubject) {
      setSelectedSubject(null);
    } else if (selectedResourceType) {
      setSelectedResourceType(null);
    } else if (selectedClass) {
      setSelectedClass(null);
    }
  };

  const resetNavigation = () => {
    setSelectedClass(null);
    setSelectedResourceType(null);
    setSelectedSubject(null);
    setSelectedTerm(null);
  };

  const getTitle = () => {
    if (selectedTerm && selectedSubject && selectedClass && selectedResourceType) {
      const className = CLASS_LEVELS.find(c => c.id === selectedClass)?.name;
      const resourceTypeName = selectedResourceType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      const termName = selectedTerm.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      
      if (isMobile) {
        // Shorter format for mobile
        return `${className?.split(' ')[0]} ${className?.split(' ')[1] || ''} - ${selectedSubject} - ${termName}`;
      }
      return `${className} - ${resourceTypeName} - ${selectedSubject} - ${termName}`;
    }
    if (selectedSubject && selectedClass && selectedResourceType) {
      const className = CLASS_LEVELS.find(c => c.id === selectedClass)?.name;
      const resourceTypeName = selectedResourceType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      
      if (isMobile) {
        return `${className?.split(' ')[0]} ${className?.split(' ')[1] || ''} - ${selectedSubject}`;
      }
      return `${className} - ${resourceTypeName} - ${selectedSubject} - Select Term`;
    }
    if (selectedResourceType && selectedClass) {
      const className = CLASS_LEVELS.find(c => c.id === selectedClass)?.name;
      if (isMobile) {
        return `${className?.split(' ')[0]} ${className?.split(' ')[1] || ''}`;
      }
      return `${className} - Select Subject`;
    }
    if (selectedClass) {
      const className = CLASS_LEVELS.find(c => c.id === selectedClass)?.name;
      if (isMobile) {
        return className?.split(' ')[0] + ' ' + (className?.split(' ')[1] || '');
      }
      return `${className} - Select Resource Type`;
    }
    return isMobile ? "SOMA Library" : "SOMA Educational Library";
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
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg">
        <div className="container mx-auto">
          {/* Main header row */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {(selectedClass || selectedResourceType || selectedSubject || selectedTerm) ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBack}
                  className="text-white hover:bg-white/10 flex-shrink-0"
                >
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  {isMobile ? '' : 'Back'}
                </Button>
              ) : (
                <Link to="/">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-white hover:bg-white/10 flex-shrink-0"
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    {isMobile ? '' : 'Home'}
                  </Button>
                </Link>
              )}
              <img src={somaLogo} alt="SOMA" className="h-6 w-6 flex-shrink-0 bg-white rounded-full border border-muted shadow-sm" />
              <h1 className={`font-bold truncate text-white drop-shadow-sm ${isMobile ? 'text-sm' : 'text-xl'}`}>
                {getTitle()}
              </h1>
            </div>
          </div>
          
          {/* Controls row - stack on mobile */}
          {(selectedTerm || !isMobile) && (
            <div className={`flex items-center gap-3 ${isMobile ? 'flex-col space-y-2' : 'justify-end'}`}>
              {selectedTerm && (
                <div className={`relative ${isMobile ? 'w-full' : ''}`}>
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-primary-foreground/60" />
                  <Input
                    placeholder="Search resources..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`pl-10 bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/60 ${isMobile ? 'w-full' : ''}`}
                  />
                </div>
              )}
              <Button
                onClick={() => setShowUpload(true)}
                variant="secondary"
                size="sm"
                className={isMobile ? 'w-full' : ''}
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Resource
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        {!selectedClass && (
          <ClassSelection onSelectClass={setSelectedClass} />
        )}
        
        {selectedClass && !selectedResourceType && (
          <ResourceTypeSelection
            classLevel={selectedClass}
            onSelectResourceType={setSelectedResourceType}
          />
        )}
        
        {selectedClass && selectedResourceType && !selectedSubject && (
          <SubjectSelection
            classLevel={selectedClass}
            resourceType={selectedResourceType}
            onSelectSubject={setSelectedSubject}
          />
        )}
        
        {selectedClass && selectedResourceType && selectedSubject && !selectedTerm && (
          <TermSelection
            classLevel={selectedClass}
            resourceType={selectedResourceType}
            subject={selectedSubject}
            onSelectTerm={setSelectedTerm}
          />
        )}
        
        {selectedClass && selectedResourceType && selectedSubject && selectedTerm && (
          <ResourceList
            classLevel={selectedClass}
            resourceType={selectedResourceType}
            subject={selectedSubject}
            term={selectedTerm}
            searchQuery={searchQuery}
          />
        )}
      </main>
      
      <Navigation />
    </div>
  );
};

export default Library;