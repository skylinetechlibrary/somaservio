import { useState } from "react";
import { ArrowLeft, Upload, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import ResourceList from "@/components/library/ResourceList";
import UploadForm from "@/components/library/UploadForm";
import LibraryFilterBar from "@/components/library/LibraryFilterBar";
import type { ClassLevel, ResourceType, EducationLevel } from "@/lib/constants";
import somaLogo from "@/assets/soma-logo-new.png";
import Navigation from "@/components/Navigation";
import { Link } from "react-router-dom";

const Library = () => {
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [selectedClass, setSelectedClass] = useState<ClassLevel | null>(null);
  const [selectedResourceType, setSelectedResourceType] = useState<ResourceType | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const isMobile = useIsMobile();

  const hasFilters = selectedClass && selectedResourceType && selectedSubject && selectedTerm;

  const handleFilterChange = (filters: {
    educationLevel: EducationLevel | null;
    classLevel: ClassLevel | null;
    resourceType: ResourceType | null;
    term: string | null;
    subject: string | null;
  }) => {
    setEducationLevel(filters.educationLevel);
    setSelectedClass(filters.classLevel);
    setSelectedResourceType(filters.resourceType);
    setSelectedTerm(filters.term);
    setSelectedSubject(filters.subject);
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
              <img src={somaLogo} alt="SOMA" className="h-6 w-6 flex-shrink-0 bg-white rounded-full border border-muted shadow-sm" />
              <h1 className={`font-bold truncate text-white drop-shadow-sm ${isMobile ? 'text-sm' : 'text-xl'}`}>
                {isMobile ? "Library" : "SOMA Library"}
              </h1>
            </div>
            <Button
              onClick={() => setShowUpload(true)}
              variant="secondary"
              size="sm"
              className="h-8 flex-shrink-0"
            >
              <Upload className="h-4 w-4 mr-1" />
              {!isMobile && 'Upload'}
            </Button>
          </div>
        </div>
      </header>

      <LibraryFilterBar onFilterChange={handleFilterChange} />

      <main className="container mx-auto px-3 py-4 pb-24 md:pb-6">
        {hasFilters ? (
          <>
            {searchQuery && (
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search resources..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
            )}
            <ResourceList
              classLevel={selectedClass}
              resourceType={selectedResourceType}
              subject={selectedSubject}
              term={selectedTerm}
              searchQuery={searchQuery}
            />
          </>
        ) : (
          <div className="text-center py-12">
            <Search className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-medium text-foreground mb-2">
              Select filters to browse resources
            </h3>
            <p className="text-muted-foreground">
              Use the filter bar above to find educational resources
            </p>
          </div>
        )}
      </main>
      
      <Navigation />
    </div>
  );
};

export default Library;