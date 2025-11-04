import { useState, useEffect } from "react";
import { Filter } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { EDUCATION_LEVELS, CLASS_LEVELS_BY_EDUCATION, RESOURCE_TYPES, TERMS, SUBJECTS_BY_CLASS } from "@/lib/constants";
import type { ClassLevel, ResourceType, EducationLevel } from "@/lib/constants";
import { useIsMobile } from "@/hooks/use-mobile";

interface LibraryFilterBarProps {
  onFilterChange: (filters: {
    educationLevel: EducationLevel | null;
    classLevel: ClassLevel | null;
    resourceType: ResourceType | null;
    term: string | null;
    subject: string | null;
  }) => void;
}

const LibraryFilterBar = ({ onFilterChange }: LibraryFilterBarProps) => {
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [classLevel, setClassLevel] = useState<ClassLevel | null>(null);
  const [resourceType, setResourceType] = useState<ResourceType | null>(null);
  const [term, setTerm] = useState<string | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [availableClasses, setAvailableClasses] = useState<any[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<readonly string[]>([]);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (educationLevel) {
      setAvailableClasses([...CLASS_LEVELS_BY_EDUCATION[educationLevel]]);
      setClassLevel(null);
      setSubject(null);
    } else {
      setAvailableClasses([]);
    }
  }, [educationLevel]);

  useEffect(() => {
    if (classLevel) {
      const subjects = SUBJECTS_BY_CLASS[classLevel] || [];
      setAvailableSubjects([...subjects]);
      setSubject(null);
    } else {
      setAvailableSubjects([]);
    }
  }, [classLevel]);

  useEffect(() => {
    onFilterChange({
      educationLevel,
      classLevel,
      resourceType,
      term,
      subject,
    });
  }, [educationLevel, classLevel, resourceType, term, subject]);

  const handleClearFilters = () => {
    setEducationLevel(null);
    setClassLevel(null);
    setResourceType(null);
    setTerm(null);
    setSubject(null);
  };

  return (
    <div className="sticky top-0 z-50 bg-background border-b border-border shadow-sm">
      <div className="container mx-auto px-3 py-3">
        <div className={`flex items-center gap-2 ${isMobile ? 'flex-col' : 'flex-wrap'}`}>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Filter className="h-4 w-4" />
            <span className="text-sm font-medium">Filters:</span>
          </div>

          {/* Education Level */}
          <Select
            value={educationLevel || ""}
            onValueChange={(value) => setEducationLevel(value as EducationLevel)}
          >
            <SelectTrigger className={`${isMobile ? 'w-full' : 'w-[140px]'} h-8 text-xs`}>
              <SelectValue placeholder="Level" />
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
          <Select
            value={classLevel || ""}
            onValueChange={(value) => setClassLevel(value as ClassLevel)}
            disabled={!educationLevel}
          >
            <SelectTrigger className={`${isMobile ? 'w-full' : 'w-[140px]'} h-8 text-xs`}>
              <SelectValue placeholder="Class" />
            </SelectTrigger>
            <SelectContent className="bg-popover z-[60]">
              {availableClasses.map((cls) => (
                <SelectItem key={cls.id} value={cls.id} className="text-xs">
                  {cls.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Resource Type */}
          <Select
            value={resourceType || ""}
            onValueChange={(value) => setResourceType(value as ResourceType)}
          >
            <SelectTrigger className={`${isMobile ? 'w-full' : 'w-[140px]'} h-8 text-xs`}>
              <SelectValue placeholder="Resource" />
            </SelectTrigger>
            <SelectContent className="bg-popover z-[60]">
              {RESOURCE_TYPES.map((type) => (
                <SelectItem key={type.id} value={type.id} className="text-xs">
                  {type.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Subject */}
          <Select
            value={subject || ""}
            onValueChange={setSubject}
            disabled={!classLevel}
          >
            <SelectTrigger className={`${isMobile ? 'w-full' : 'w-[140px]'} h-8 text-xs`}>
              <SelectValue placeholder="Subject" />
            </SelectTrigger>
            <SelectContent className="bg-popover z-[60] max-h-[300px]">
              {availableSubjects.map((subj) => (
                <SelectItem key={subj} value={subj} className="text-xs">
                  {subj}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Term */}
          <Select value={term || ""} onValueChange={setTerm}>
            <SelectTrigger className={`${isMobile ? 'w-full' : 'w-[120px]'} h-8 text-xs`}>
              <SelectValue placeholder="Term" />
            </SelectTrigger>
            <SelectContent className="bg-popover z-[60]">
              {TERMS.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-xs">
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Clear Filters */}
          {(educationLevel || classLevel || resourceType || term || subject) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className={`h-8 text-xs ${isMobile ? 'w-full' : ''}`}
            >
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default LibraryFilterBar;
