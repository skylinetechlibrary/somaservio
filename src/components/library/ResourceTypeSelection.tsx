import { useState, useEffect } from "react";
import { FileText, Calendar, ClipboardList, BookOpen, Scroll, BarChart3, Clock, Book } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RESOURCE_TYPES } from "@/lib/constants";
import type { ClassLevel, ResourceType } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";

interface ResourceTypeSelectionProps {
  classLevel: ClassLevel;
  onSelectResourceType: (resourceType: ResourceType) => void;
}

const ResourceTypeSelection = ({ classLevel, onSelectResourceType }: ResourceTypeSelectionProps) => {
  const [resourceCounts, setResourceCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchResourceCounts();
  }, [classLevel]);

  const fetchResourceCounts = async () => {
    const counts: Record<string, number> = {};
    
    for (const resourceType of RESOURCE_TYPES) {
      const { count } = await supabase
        .from('resources')
        .select('*', { count: 'exact', head: true })
        .eq('class_level', classLevel)
        .eq('resource_type', resourceType.id)
        .eq('status', 'approved');
      
      counts[resourceType.id] = count || 0;
    }
    
    setResourceCounts(counts);
  };
  // UNEB reports and timetables only for Primary 7, Senior 4, Senior 6
  const unebClasses = ['primary_seven', 'senior_four', 'senior_six'];
  const showUnebResources = unebClasses.includes(classLevel);
  
  const filteredResourceTypes = RESOURCE_TYPES.filter(resourceType => {
    if (resourceType.id === 'uneb_reports' || resourceType.id === 'uneb_timetables') {
      return showUnebResources;
    }
    return true;
  });

  const getResourceTypeIcon = (typeId: string) => {
    switch (typeId) {
      case 'lesson_notes':
        return <FileText className="h-8 w-8" />;
      case 'schemes_of_work':
        return <ClipboardList className="h-8 w-8" />;
      case 'past_papers':
        return <Scroll className="h-8 w-8" />;
      case 'work_books':
        return <BookOpen className="h-8 w-8" />;
      case 'curriculum':
        return <Book className="h-8 w-8" />;
      case 'uneb_reports':
        return <BarChart3 className="h-8 w-8" />;
      case 'uneb_timetables':
        return <Clock className="h-8 w-8" />;
      case 'reading_books':
        return <Book className="h-8 w-8" />;
      default:
        return <FileText className="h-8 w-8" />;
    }
  };

  const getResourceTypeDescription = (typeId: string) => {
    switch (typeId) {
      case 'lesson_notes':
        return 'Teacher preparation notes and lesson plans';
      case 'schemes_of_work':
        return 'Comprehensive curriculum planning documents';
      case 'past_papers':
        return 'Previous examination papers and tests';
      case 'work_books':
        return 'Student exercise books and practice materials';
      case 'curriculum':
        return 'Official curriculum documents and guidelines';
      case 'uneb_reports':
        return 'Uganda National Examinations Board reports';
      case 'uneb_timetables':
        return 'Official examination timetables';
      case 'reading_books':
        return 'Books for reading and literacy development';
      default:
        return 'Educational resources and materials';
    }
  };

  const getResourceTypeColor = (typeId: string) => {
    const colors = {
      lesson_notes: "border-secondary/30 hover:border-secondary hover:bg-secondary/5 shadow-card hover:shadow-elegant",
      schemes_of_work: "border-primary/30 hover:border-primary hover:bg-primary/5 shadow-card hover:shadow-elegant", 
      past_papers: "border-accent/30 hover:border-accent hover:bg-accent/5 shadow-card hover:shadow-elegant",
      work_books: "border-secondary/30 hover:border-secondary hover:bg-secondary/5 shadow-card hover:shadow-elegant",
      curriculum: "border-primary/30 hover:border-primary hover:bg-primary/5 shadow-card hover:shadow-elegant",
      uneb_reports: "border-accent/30 hover:border-accent hover:bg-accent/5 shadow-card hover:shadow-elegant",
      uneb_timetables: "border-secondary/30 hover:border-secondary hover:bg-secondary/5 shadow-card hover:shadow-elegant",
      reading_books: "border-primary/30 hover:border-primary hover:bg-primary/5 shadow-card hover:shadow-elegant",
    };
    return colors[typeId as keyof typeof colors] || "border-border hover:border-border/60 hover:bg-muted/20 shadow-card hover:shadow-elegant";
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-foreground mb-2">Select Resource Type</h2>
        <p className="text-lg text-muted-foreground">Choose the type of educational material you're looking for</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredResourceTypes.map((resourceType) => {
          const count = resourceCounts[resourceType.id] || 0;
          return (
            <Card
              key={resourceType.id}
              className={`cursor-pointer transition-all duration-300 transform hover:scale-105 ${getResourceTypeColor(resourceType.id)}`}
              onClick={() => onSelectResourceType(resourceType.id as ResourceType)}
            >
              <CardHeader className="pb-3 bg-gradient-to-r from-card to-muted/10 rounded-t-lg">
                <CardTitle className="flex items-center justify-between text-lg text-foreground">
                  <div className="flex items-center gap-3">
                    {getResourceTypeIcon(resourceType.id)}
                    {resourceType.name}
                  </div>
                  <span className="text-sm font-normal text-muted-foreground">{count}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">
                  {getResourceTypeDescription(resourceType.id)}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default ResourceTypeSelection;