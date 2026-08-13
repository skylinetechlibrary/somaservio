import { useState, useEffect } from "react";
import { GraduationCap, School, Baby, Briefcase, BookOpen } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EDUCATION_LEVELS } from "@/lib/constants";
import type { EducationLevel } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";

interface EducationLevelSelectionProps {
  onSelectLevel: (level: EducationLevel) => void;
}

const EducationLevelSelection = ({ onSelectLevel }: EducationLevelSelectionProps) => {
  const [resourceCounts, setResourceCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchResourceCounts();
  }, []);

  const fetchResourceCounts = async () => {
    const counts: Record<string, number> = {};
    
    for (const level of EDUCATION_LEVELS) {
      const { count } = await supabase
        .from('resources')
        .select('*', { count: 'exact', head: true })
        .eq('education_level', level.id)
        .eq('status', 'approved')
        .eq('public_library', true);
      
      counts[level.id] = count || 0;
    }
    
    setResourceCounts(counts);
  };

  const getLevelIcon = (levelId: string) => {
    switch (levelId) {
      case 'early_years':
        return <Baby className="h-4 w-4" />;
      case 'primary':
        return <School className="h-4 w-4" />;
      case 'secondary':
        return <GraduationCap className="h-4 w-4" />;
      case 'vocational':
        return <Briefcase className="h-4 w-4" />;
      case 'university':
        return <BookOpen className="h-4 w-4" />;
      default:
        return <BookOpen className="h-4 w-4" />;
    }
  };

  const getLevelColor = (levelId: string) => {
    const colors = {
      early_years: "border-secondary/30 hover:border-secondary hover:bg-secondary/5",
      primary: "border-accent/30 hover:border-accent hover:bg-accent/5",
      secondary: "border-primary/30 hover:border-primary hover:bg-primary/5",
      vocational: "border-secondary/30 hover:border-secondary hover:bg-secondary/5",
      university: "border-primary/30 hover:border-primary hover:bg-primary/5",
    };
    return colors[levelId as keyof typeof colors] || "border-border hover:border-border/60 hover:bg-muted/20";
  };

  return (
    <div className="space-y-3">
      <div className="text-center mb-4">
        <h1 className="text-lg font-bold text-foreground">SOMA Library</h1>
        <p className="text-xs text-muted-foreground">Select education level</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {EDUCATION_LEVELS.map((level) => {
          const count = resourceCounts[level.id] || 0;
          return (
            <Card
              key={level.id}
              className={`cursor-pointer p-3 transition-all duration-200 ${getLevelColor(level.id)}`}
              onClick={() => onSelectLevel(level.id as EducationLevel)}
            >
              <div className="flex items-center gap-2">
                <div className="text-primary">{getLevelIcon(level.id)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{level.name}</p>
                  <p className="text-[10px] text-muted-foreground">{count} resources</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default EducationLevelSelection;
