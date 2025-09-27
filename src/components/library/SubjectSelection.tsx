import { useState, useEffect } from "react";
import { BookOpen, Calculator, Globe, Beaker, Music, Palette } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
        .eq('resource_type', resourceType);

      if (error) {
        throw error;
      }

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
    if (lowerSubject.includes('math') || lowerSubject.includes('calculator')) {
      return <Calculator className="h-6 w-6" />;
    }
    if (lowerSubject.includes('science') || lowerSubject.includes('biology') || lowerSubject.includes('chemistry') || lowerSubject.includes('physics')) {
      return <Beaker className="h-6 w-6" />;
    }
    if (lowerSubject.includes('geography') || lowerSubject.includes('history') || lowerSubject.includes('sst')) {
      return <Globe className="h-6 w-6" />;
    }
    if (lowerSubject.includes('music') || lowerSubject.includes('songs')) {
      return <Music className="h-6 w-6" />;
    }
    if (lowerSubject.includes('art') || lowerSubject.includes('fine')) {
      return <Palette className="h-6 w-6" />;
    }
    return <BookOpen className="h-6 w-6" />;
  };

  const getSubjectColor = (subject: string) => {
    const lowerSubject = subject.toLowerCase();
    if (lowerSubject.includes('math')) {
      return "border-blue-200 hover:border-blue-300 hover:bg-blue-50";
    }
    if (lowerSubject.includes('science') || lowerSubject.includes('biology') || lowerSubject.includes('chemistry') || lowerSubject.includes('physics')) {
      return "border-green-200 hover:border-green-300 hover:bg-green-50";
    }
    if (lowerSubject.includes('english') || lowerSubject.includes('literacy')) {
      return "border-purple-200 hover:border-purple-300 hover:bg-purple-50";
    }
    if (lowerSubject.includes('geography') || lowerSubject.includes('history') || lowerSubject.includes('sst')) {
      return "border-orange-200 hover:border-orange-300 hover:bg-orange-50";
    }
    if (lowerSubject.includes('music') || lowerSubject.includes('songs')) {
      return "border-pink-200 hover:border-pink-300 hover:bg-pink-50";
    }
    if (lowerSubject.includes('art') || lowerSubject.includes('fine')) {
      return "border-red-200 hover:border-red-300 hover:bg-red-50";
    }
    if (lowerSubject.includes('luganda') || lowerSubject.includes('lusoga') || lowerSubject.includes('luo') || lowerSubject.includes('acholi')) {
      return "border-yellow-200 hover:border-yellow-300 hover:bg-yellow-50";
    }
    return "border-gray-200 hover:border-gray-300 hover:bg-gray-50";
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-foreground mb-2">Select Subject</h2>
        <p className="text-lg text-muted-foreground">Choose a subject to view available resources</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {subjects.map((subject) => (
          <Card
            key={subject}
            className={`cursor-pointer transition-all duration-200 ${getSubjectColor(subject)}`}
            onClick={() => onSelectSubject(subject)}
          >
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  {getSubjectIcon(subject)}
                  <span>{subject}</span>
                </div>
                {!loading && (
                  <span className="text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded-full">
                    {subjectCounts[subject] || 0}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {subjects.length === 0 && (
        <div className="text-center py-12">
          <BookOpen className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-xl font-medium text-muted-foreground">No subjects available</h3>
          <p className="text-muted-foreground mt-2">Subjects will be added for this class level soon.</p>
        </div>
      )}
    </div>
  );
};

export default SubjectSelection;