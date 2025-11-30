import { useState, useEffect } from "react";
import { GraduationCap, Users, Baby, School } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CLASS_LEVELS, CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";
import type { ClassLevel } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";
interface ClassSelectionProps {
  onSelectClass: (classLevel: ClassLevel) => void;
  educationLevel?: string;
}
const ClassSelection = ({
  onSelectClass,
  educationLevel
}: ClassSelectionProps) => {
  const [resourceCounts, setResourceCounts] = useState<Record<string, number>>({});
  
  // Get classes based on education level
  const getClassesForLevel = () => {
    if (!educationLevel) return CLASS_LEVELS;
    
    switch (educationLevel) {
      case 'early_years':
        return CLASS_LEVELS_BY_EDUCATION.early_years;
      case 'primary':
        return CLASS_LEVELS_BY_EDUCATION.primary;
      case 'secondary':
        return CLASS_LEVELS_BY_EDUCATION.secondary;
      default:
        return CLASS_LEVELS;
    }
  };

  const classLevels = getClassesForLevel();

  useEffect(() => {
    fetchResourceCounts();
  }, [educationLevel]);
  const fetchResourceCounts = async () => {
    const counts: Record<string, number> = {};
    for (const classLevel of classLevels) {
      const {
        count
      } = await supabase.from('resources').select('*', {
        count: 'exact',
        head: true
      }).eq('class_level', classLevel.id).eq('status', 'approved');
      counts[classLevel.id] = count || 0;
    }
    setResourceCounts(counts);
  };
  const getClassIcon = (classId: string) => {
    if (classId.includes('baby') || classId.includes('middle') || classId.includes('top')) {
      return <Baby className="h-8 w-8" />;
    }
    if (classId.includes('primary')) {
      return <School className="h-8 w-8" />;
    }
    return <GraduationCap className="h-8 w-8" />;
  };
  const getClassColor = (classId: string) => {
    if (classId.includes('baby') || classId.includes('middle') || classId.includes('top')) {
      return "border-secondary/30 hover:border-secondary hover:bg-secondary/5 shadow-card hover:shadow-elegant";
    }
    if (classId.includes('primary')) {
      return "border-accent/30 hover:border-accent hover:bg-accent/5 shadow-card hover:shadow-elegant";
    }
    return "border-primary/30 hover:border-primary hover:bg-primary/5 shadow-card hover:shadow-elegant";
  };
  const groupClasses = () => {
    const earlyYears = classLevels.filter(c => c.id === 'baby_class' || c.id === 'middle_class' || c.id === 'top_class');
    const primary = classLevels.filter(c => c.id.startsWith('primary_'));
    const secondary = classLevels.filter(c => c.id.startsWith('senior_'));
    return {
      earlyYears,
      primary,
      secondary
    };
  };
  const {
    earlyYears,
    primary,
    secondary
  } = groupClasses();
  const renderClassGroup = (title: string, classes: Array<typeof CLASS_LEVELS[number]>, icon: React.ReactNode) => <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        {icon}
        <h2 className="font-bold text-foreground text-xl">{title}</h2>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {classes.map(classLevel => {
        const count = resourceCounts[classLevel.id] || 0;
        return <Card key={classLevel.id} className={`cursor-pointer transition-all duration-300 transform hover:scale-105 ${getClassColor(classLevel.id)}`} onClick={() => onSelectClass(classLevel.id as ClassLevel)}>
              <CardHeader className="pb-3 bg-gradient-to-r from-card to-muted/20 rounded-t-lg">
                <CardTitle className="flex items-center justify-between text-lg font-semibold text-foreground">
                  <div className="flex items-center gap-3">
                    {getClassIcon(classLevel.id)}
                    {classLevel.name}
                  </div>
                  <span className="text-sm font-normal text-muted-foreground">{count}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">
                  View resources for {classLevel.name.toLowerCase()}
                </p>
              </CardContent>
            </Card>;
      })}
      </div>
    </div>;
  return <div className="space-y-8">
      <div className="text-center mb-8">
        <h1 className="font-bold text-foreground mb-2 text-2xl">Select a Class</h1>
        <p className="text-muted-foreground text-sm">Choose a class to view available resources</p>
      </div>

      {earlyYears.length > 0 && renderClassGroup("Early Years", earlyYears, <Baby className="h-6 w-6 text-secondary" />)}
      {primary.length > 0 && renderClassGroup("Primary School", primary, <School className="h-6 w-6 text-accent" />)}
      {secondary.length > 0 && renderClassGroup("Secondary School", secondary, <GraduationCap className="h-6 w-6 text-primary" />)}
    </div>;
};
export default ClassSelection;