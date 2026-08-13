import { useState, useEffect } from "react";
import { Calendar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { TERMS } from "@/lib/constants";
import type { ClassLevel, ResourceType } from "@/lib/constants";

interface TermSelectionProps {
  classLevel: ClassLevel;
  resourceType: ResourceType;
  subject: string;
  onSelectTerm: (term: string) => void;
}

const TermSelection = ({ classLevel, resourceType, subject, onSelectTerm }: TermSelectionProps) => {
  const [termCounts, setTermCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTermCounts();
  }, [classLevel, resourceType, subject]);

  const fetchTermCounts = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('resources')
        .select('term')
        .eq('class_level', classLevel)
        .eq('resource_type', resourceType as any)
        .eq('subject', subject)
        .eq('status', 'approved')
        .eq('public_library', true);

      if (error) throw error;

      const counts: Record<string, number> = {};
      TERMS.forEach(term => {
        counts[term.id] = 0;
      });

      data?.forEach(resource => {
        if (resource.term && counts.hasOwnProperty(resource.term)) {
          counts[resource.term]++;
        }
      });

      setTermCounts(counts);
    } catch (error) {
      console.error('Error fetching term counts:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-center mb-4">
        <h2 className="text-lg font-bold text-foreground">Select Term</h2>
        <p className="text-xs text-muted-foreground">Choose a term for {subject}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {TERMS.map((term) => (
          <Card
            key={term.id}
            className="cursor-pointer p-3 transition-all duration-200 border-primary/30 hover:border-primary hover:bg-primary/5"
            onClick={() => onSelectTerm(term.id)}
          >
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{term.name}</p>
                {!loading && (
                  <p className="text-[10px] text-muted-foreground">{termCounts[term.id] || 0} resources</p>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default TermSelection;
