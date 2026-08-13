import { useState, useEffect } from "react";
import { GraduationCap, Baby, School } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CLASS_LEVELS, CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";
import type { ClassLevel } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";

interface ClassSelectionProps {
  onSelectClass: (classLevel: ClassLevel) => void;
  educationLevel?: string;
}

const ClassSelection = ({ onSelectClass, educationLevel }: ClassSelectionProps) => {
  const [resourceCounts, setResourceCounts] = useState<Record<string, number>>({});
  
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
    // Single query to get counts for all class levels
    const classIds = classLevels.map(c => c.id);
    const { data } = await supabase
      .from('resources')
      .select('class_level')
      .eq('status', 'approved')
      .eq('public_library', true)
      .in('class_level', classIds);
    
    const counts: Record<string, number> = {};
    classIds.forEach(id => { counts[id] = 0; });
    (data || []).forEach(r => {
      counts[r.class_level] = (counts[r.class_level] || 0) + 1;
    });
    setResourceCounts(counts);
  };

  const getClassIcon = (classId: string) => {
    if (classId.includes('baby') || classId.includes('middle') || classId.includes('top')) {
      return <Baby className="h-4 w-4" />;
    }
    if (classId.includes('primary')) {
      return <School className="h-4 w-4" />;
    }
    return <GraduationCap className="h-4 w-4" />;
  };

  const getClassColor = (classId: string) => {
    if (classId.includes('baby') || classId.includes('middle') || classId.includes('top')) {
      return "border-secondary/30 hover:border-secondary hover:bg-secondary/5";
    }
    if (classId.includes('primary')) {
      return "border-accent/30 hover:border-accent hover:bg-accent/5";
    }
    return "border-primary/30 hover:border-primary hover:bg-primary/5";
  };

  const groupClasses = () => {
    const earlyYears = classLevels.filter(c => c.id === 'baby_class' || c.id === 'middle_class' || c.id === 'top_class');
    const primary = classLevels.filter(c => c.id.startsWith('primary_'));
    const secondary = classLevels.filter(c => c.id.startsWith('senior_'));
    return { earlyYears, primary, secondary };
  };

  const { earlyYears, primary, secondary } = groupClasses();

  const renderClassGroup = (title: string, classes: Array<typeof CLASS_LEVELS[number]>, icon: React.ReactNode) => (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {classes.map(classLevel => {
          const count = resourceCounts[classLevel.id] || 0;
          return (
            <Card
              key={classLevel.id}
              className={`cursor-pointer p-3 transition-all duration-200 ${getClassColor(classLevel.id)}`}
              onClick={() => onSelectClass(classLevel.id as ClassLevel)}
            >
              <div className="flex items-center gap-2">
                <div className="text-primary">{getClassIcon(classLevel.id)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{classLevel.name}</p>
                  <p className="text-[10px] text-muted-foreground">{count} resources</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="text-center mb-4">
        <h1 className="text-lg font-bold text-foreground">Select a Class</h1>
        <p className="text-xs text-muted-foreground">Choose a class to view resources</p>
      </div>

      {earlyYears.length > 0 && renderClassGroup("Early Years", earlyYears, <Baby className="h-4 w-4 text-secondary" />)}
      {primary.length > 0 && renderClassGroup("Primary School", primary, <School className="h-4 w-4 text-accent" />)}
      {secondary.length > 0 && renderClassGroup("Secondary School", secondary, <GraduationCap className="h-4 w-4 text-primary" />)}
    </div>
  );
};

export default ClassSelection;
