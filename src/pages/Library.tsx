import { useState } from "react";
import { ArrowLeft, BookOpen, Upload, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ClassSelection from "@/components/library/ClassSelection";
import ResourceTypeSelection from "@/components/library/ResourceTypeSelection";
import SubjectSelection from "@/components/library/SubjectSelection";
import TermSelection from "@/components/library/TermSelection";
import ResourceList from "@/components/library/ResourceList";
import UploadForm from "@/components/library/UploadForm";
import { CLASS_LEVELS } from "@/lib/constants";
import type { ClassLevel, ResourceType } from "@/lib/constants";

const Library = () => {
  const [selectedClass, setSelectedClass] = useState<ClassLevel | null>(null);
  const [selectedResourceType, setSelectedResourceType] = useState<ResourceType | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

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
      return `${className} - ${resourceTypeName} - ${selectedSubject} - ${termName}`;
    }
    if (selectedSubject && selectedClass && selectedResourceType) {
      const className = CLASS_LEVELS.find(c => c.id === selectedClass)?.name;
      const resourceTypeName = selectedResourceType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      return `${className} - ${resourceTypeName} - ${selectedSubject} - Select Term`;
    }
    if (selectedResourceType && selectedClass) {
      const className = CLASS_LEVELS.find(c => c.id === selectedClass)?.name;
      return `${className} - Select Subject`;
    }
    if (selectedClass) {
      const className = CLASS_LEVELS.find(c => c.id === selectedClass)?.name;
      return `${className} - Select Resource Type`;
    }
    return "Educational Library";
  };

  if (showUpload) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-primary text-primary-foreground p-4 shadow-lg">
          <div className="container mx-auto flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowUpload(false)}
              className="text-primary-foreground hover:bg-primary-foreground/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Library
            </Button>
            <BookOpen className="h-6 w-6" />
            <h1 className="text-xl font-bold">Upload Resource</h1>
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
      <header className="bg-primary text-primary-foreground p-4 shadow-lg">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            {(selectedClass || selectedResourceType || selectedSubject || selectedTerm) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBack}
                className="text-primary-foreground hover:bg-primary-foreground/10"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
            )}
            <BookOpen className="h-6 w-6" />
            <h1 className="text-xl font-bold">{getTitle()}</h1>
          </div>
          <div className="flex items-center gap-4">
            {selectedTerm && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-primary-foreground/60" />
                <Input
                  placeholder="Search resources..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/60"
                />
              </div>
            )}
            <Button
              onClick={() => setShowUpload(true)}
              variant="secondary"
              size="sm"
            >
              <Upload className="h-4 w-4 mr-2" />
              Upload Resource
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6">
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
    </div>
  );
};

export default Library;