import { useState, useEffect } from "react";
import { BookOpen, Calculator, Globe, Beaker, Music, Palette } from "lucide-react";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { SUBJECTS_BY_CLASS } from "@/lib/constants";
import type { ClassLevel, ResourceType } from "@/lib/constants";

interface SubjectSelectionProps {
  classLevel: ClassLevel;
  resourceType: ResourceType;
  onSelectSubject: (subject: string) => void;
}

const SubjectSelection = ({ classLevel, resourceType, onSelectSubject }: SubjectSelectionProps) => {
  const subjects = SUBJECTS_BY_CLASS[classLevel] || [];
  const [subjectCounts, setSubjectCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSubjectCounts();
  }, [classLevel, resourceType]);

  const fetchSubjectCounts = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('resources')
        .select('subject')
        .eq('class_level', classLevel)
        .eq('resource_type', resourceType as any)
        .eq('public_library', true);

      if (error) throw error;

      const counts: Record<string, number> = {};
      subjects.forEach(subject => {
        counts[subject] = 0;
      });

      data?.forEach(resource => {
        if (resource.subject && counts.hasOwnProperty(resource.subject)) {
          counts[resource.subject]++;
        }
      });

      setSubjectCounts(counts);
    } catch (error) {
      console.error('Error fetching subject counts:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSubjectIcon = (subject: string) => {
    const lowerSubject = subject.toLowerCase();
    if (lowerSubject.includes('math')) return <Calculator className="h-4 w-4" />;
    if (lowerSubject.includes('science') || lowerSubject.includes('biology') || lowerSubject.includes('chemistry') || lowerSubject.includes('physics')) {
      return <Beaker className="h-4 w-4" />;
    }
    if (lowerSubject.includes('geography') || lowerSubject.includes('history') || lowerSubject.includes('sst')) {
      return <Globe className="h-4 w-4" />;
    }
    if (lowerSubject.includes('music')) return <Music className="h-4 w-4" />;
    if (lowerSubject.includes('art')) return <Palette className="h-4 w-4" />;
    return <BookOpen className="h-4 w-4" />;
  };

  const getSubjectColor = (subject: string) => {
    const lowerSubject = subject.toLowerCase();
    if (lowerSubject.includes('math')) return "border-primary/30 hover:border-primary hover:bg-primary/5";
    if (lowerSubject.includes('science') || lowerSubject.includes('biology') || lowerSubject.includes('chemistry') || lowerSubject.includes('physics')) {
      return "border-secondary/30 hover:border-secondary hover:bg-secondary/5";
    }
    if (lowerSubject.includes('english') || lowerSubject.includes('literacy')) {
      return "border-accent/30 hover:border-accent hover:bg-accent/5";
    }
    return "border-border hover:border-border/60 hover:bg-muted/20";
  };

  return (
    <div className="space-y-3">
      <div className="text-center mb-4">
        <h2 className="text-lg font-bold text-foreground">Select Subject</h2>
        <p className="text-xs text-muted-foreground">Choose a subject</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {subjects.map((subject) => (
          <Card
            key={subject}
            className={`cursor-pointer p-3 transition-all duration-200 ${getSubjectColor(subject)}`}
            onClick={() => onSelectSubject(subject)}
          >
            <div className="flex items-center gap-2">
              <div className="text-primary">{getSubjectIcon(subject)}</div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{subject}</p>
                {!loading && (
                  <p className="text-[10px] text-muted-foreground">{subjectCounts[subject] || 0} resources</p>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {subjects.length === 0 && (
        <div className="text-center py-8">
          <BookOpen className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-xs text-muted-foreground">No subjects available</p>
        </div>
      )}
    </div>
  );
};

export default SubjectSelection;
