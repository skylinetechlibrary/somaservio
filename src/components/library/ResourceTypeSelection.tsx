import { useState, useEffect } from "react";
import { FileText, ClipboardList, Scroll, BookOpen, Book, BarChart3, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { RESOURCE_TYPES } from "@/lib/constants";
import type { ClassLevel, ResourceType } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";

interface ResourceTypeSelectionProps {
  classLevel: ClassLevel;
  onSelectResourceType: (resourceType: ResourceType) => void;
}

const ResourceTypeSelection = ({ classLevel, onSelectResourceType }: ResourceTypeSelectionProps) => {
  const [resourceCounts, setResourceCounts] = useState<Record<string, number>>({});
  const [types, setTypes] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    (async () => {
      // Always fetch latest admin-managed resource types
      const { data, error } = await (supabase as any)
        .from('resource_types')
        .select('id, name, active, display_order')
        .eq('active', true)
        .order('display_order');
      if (!error && data && data.length > 0) {
        setTypes(data.map((r: any) => ({ id: r.id, name: r.name })));
      } else {
        setTypes(RESOURCE_TYPES.map((r) => ({ id: r.id, name: r.name })));
      }
    })();
  }, []);

  useEffect(() => {
    if (types.length === 0) return;
    fetchResourceCounts();
  }, [classLevel, types]);

  const fetchResourceCounts = async () => {
    const counts: Record<string, number> = {};
    await Promise.all(
      types.map(async (rt) => {
        const { count } = await supabase
          .from('resources')
          .select('*', { count: 'exact', head: true })
          .eq('class_level', classLevel)
          .eq('resource_type', rt.id as any)
          .eq('status', 'approved')
          .eq('public_library', true);
        counts[rt.id] = count || 0;
      })
    );
    setResourceCounts(counts);
  };

  const unebClasses = ['primary_seven', 'senior_four', 'senior_six'];
  const showUnebResources = unebClasses.includes(classLevel);

  const filteredResourceTypes = types.filter((rt) => {
    if (rt.id === 'uneb_reports' || rt.id === 'uneb_timetables') {
      return showUnebResources;
    }
    return true;
  });

  const getResourceTypeIcon = (typeId: string) => {
    switch (typeId) {
      case 'lesson_notes':
        return <FileText className="h-4 w-4" />;
      case 'schemes_of_work':
        return <ClipboardList className="h-4 w-4" />;
      case 'past_papers':
        return <Scroll className="h-4 w-4" />;
      case 'work_books':
        return <BookOpen className="h-4 w-4" />;
      case 'curriculum':
        return <Book className="h-4 w-4" />;
      case 'uneb_reports':
        return <BarChart3 className="h-4 w-4" />;
      case 'uneb_timetables':
        return <Clock className="h-4 w-4" />;
      case 'reading_books':
        return <Book className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getResourceTypeColor = (typeId: string) => {
    const colors: Record<string, string> = {
      lesson_notes: "border-secondary/30 hover:border-secondary hover:bg-secondary/5",
      schemes_of_work: "border-primary/30 hover:border-primary hover:bg-primary/5", 
      past_papers: "border-accent/30 hover:border-accent hover:bg-accent/5",
      work_books: "border-secondary/30 hover:border-secondary hover:bg-secondary/5",
      curriculum: "border-primary/30 hover:border-primary hover:bg-primary/5",
      uneb_reports: "border-accent/30 hover:border-accent hover:bg-accent/5",
      uneb_timetables: "border-secondary/30 hover:border-secondary hover:bg-secondary/5",
      reading_books: "border-primary/30 hover:border-primary hover:bg-primary/5",
    };
    return colors[typeId] || "border-border hover:border-border/60 hover:bg-muted/20";
  };

  return (
    <div className="space-y-3">
      <div className="text-center mb-4">
        <h2 className="text-lg font-bold text-foreground">Select Resource Type</h2>
        <p className="text-xs text-muted-foreground">Choose the type of material</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {filteredResourceTypes.map((resourceType) => {
          const count = resourceCounts[resourceType.id] || 0;
          return (
            <Card
              key={resourceType.id}
              className={`cursor-pointer p-3 transition-all duration-200 ${getResourceTypeColor(resourceType.id)}`}
              onClick={() => onSelectResourceType(resourceType.id as ResourceType)}
            >
              <div className="flex items-center gap-2">
                <div className="text-primary">{getResourceTypeIcon(resourceType.id)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{resourceType.name}</p>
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

export default ResourceTypeSelection;
