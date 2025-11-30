import { useState, useEffect } from "react";
import { GraduationCap, School, Baby, Briefcase, BookOpen } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
        .eq('status', 'approved');
      
      counts[level.id] = count || 0;
    }
    
    setResourceCounts(counts);
  };

  const getLevelIcon = (levelId: string) => {
    switch (levelId) {
      case 'early_years':
        return <Baby className="h-8 w-8" />;
      case 'primary':
        return <School className="h-8 w-8" />;
      case 'secondary':
        return <GraduationCap className="h-8 w-8" />;
      case 'vocational':
        return <Briefcase className="h-8 w-8" />;
      case 'university':
        return <BookOpen className="h-8 w-8" />;
      default:
        return <BookOpen className="h-8 w-8" />;
    }
  };

  const getLevelColor = (levelId: string) => {
    const colors = {
      early_years: "border-secondary/30 hover:border-secondary hover:bg-secondary/5 shadow-card hover:shadow-elegant",
      primary: "border-accent/30 hover:border-accent hover:bg-accent/5 shadow-card hover:shadow-elegant",
      secondary: "border-primary/30 hover:border-primary hover:bg-primary/5 shadow-card hover:shadow-elegant",
      vocational: "border-secondary/30 hover:border-secondary hover:bg-secondary/5 shadow-card hover:shadow-elegant",
      university: "border-primary/30 hover:border-primary hover:bg-primary/5 shadow-card hover:shadow-elegant",
    };
    return colors[levelId as keyof typeof colors] || "border-border hover:border-border/60 hover:bg-muted/20 shadow-card hover:shadow-elegant";
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">SOMA Library</h1>
        <p className="text-lg text-muted-foreground">Select your education level to get started</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {EDUCATION_LEVELS.map((level) => {
          const count = resourceCounts[level.id] || 0;
          return (
            <Card
              key={level.id}
              className={`cursor-pointer transition-all duration-300 transform hover:scale-105 ${getLevelColor(level.id)}`}
              onClick={() => onSelectLevel(level.id as EducationLevel)}
            >
              <CardHeader className="pb-3 bg-gradient-to-r from-card to-muted/10 rounded-t-lg">
                <CardTitle className="flex items-center justify-between text-lg text-foreground">
                  <div className="flex items-center gap-3">
                    {getLevelIcon(level.id)}
                    {level.name}
                  </div>
                  <span className="text-sm font-normal text-muted-foreground">{count}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">
                  Browse resources for {level.name.toLowerCase()}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default EducationLevelSelection;
