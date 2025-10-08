import { useState, useEffect } from "react";
import { Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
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
        .eq('resource_type', resourceType)
        .eq('subject', subject)
        .eq('status', 'approved');

      if (error) {
        throw error;
      }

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
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-foreground mb-2">Select Term</h2>
        <p className="text-lg text-muted-foreground">Choose a term to view available resources for {subject}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-3">
        {TERMS.map((term) => (
          <Card
            key={term.id}
            className="cursor-pointer transition-all duration-300 transform hover:scale-105 border-primary/30 hover:border-primary hover:bg-primary/5 shadow-card hover:shadow-elegant"
            onClick={() => onSelectTerm(term.id)}
          >
            <CardHeader className="pb-2 bg-gradient-to-r from-card to-muted/10 rounded-t-lg">
              <CardTitle className="flex items-center justify-between text-sm text-foreground">
                <div className="flex items-center gap-2">
                  <Calendar className="h-6 w-6 text-primary" />
                  <span>{term.name}</span>
                </div>
                {!loading && (
                  <span className="text-xs bg-muted text-muted-foreground px-2 py-1 rounded-full">
                    {termCounts[term.id] || 0} resources
                  </span>
                )}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Quick Select Dropdown */}
      <div className="max-w-md mx-auto">
        <Label htmlFor="term-select">Or select from dropdown:</Label>
        <Select onValueChange={onSelectTerm}>
          <SelectTrigger>
            <SelectValue placeholder="Select a term" />
          </SelectTrigger>
          <SelectContent>
            {TERMS.map((term) => (
              <SelectItem key={term.id} value={term.id}>
                {term.name} {!loading && `(${termCounts[term.id] || 0} resources)`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default TermSelection;