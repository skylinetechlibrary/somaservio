import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface Props { schoolId: string; }

interface Resource {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_name: string | null;
  resource_type: string;
  file_path: string | null;
  is_free: boolean;
  created_at: string;
}

const SchoolResourcesPublicTab = ({ schoolId }: Props) => {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResources = async () => {
      const { data } = await supabase
        .from('school_resources')
        .select('id, title, description, subject, class_name, resource_type, file_path, is_free, created_at')
        .eq('school_id', schoolId)
        .eq('is_public', true)
        .eq('is_free', true)
        .order('created_at', { ascending: false })
        .limit(20);
      setResources((data as Resource[]) || []);
      setLoading(false);
    };
    fetchResources();
  }, [schoolId]);

  const typeEmoji = (t: string) => {
    const map: Record<string, string> = { notes: '📒', homework: '📝', holiday_package: '📦', exam: '📋', quiz: '❓', syllabus: '📚' };
    return map[t] || '📄';
  };

  const getFileUrl = (path: string) => {
    const { data } = supabase.storage.from('school-resources').getPublicUrl(path);
    return data.publicUrl;
  };

  if (loading) return <div className="container mx-auto px-4 py-8 text-center text-muted-foreground">Loading resources...</div>;

  if (resources.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
        <p className="text-muted-foreground">No public resources available</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 space-y-2">
      {resources.map(res => (
        <Card key={res.id}>
          <CardContent className="p-3">
            <div className="flex items-start gap-3">
              <span className="text-xl">{typeEmoji(res.resource_type)}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">{res.title}</p>
                  <Badge variant="secondary" className="text-[10px]">Free</Badge>
                </div>
                {res.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{res.description}</p>}
                <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                  {res.subject && <span>{res.subject}</span>}
                  {res.class_name && <span>• {res.class_name}</span>}
                  <span>• {res.resource_type.replace('_', ' ')}</span>
                </div>
              </div>
              {res.file_path && (
                <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" asChild>
                  <a href={getFileUrl(res.file_path)} target="_blank" rel="noopener noreferrer">
                    <Download className="h-4 w-4" />
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default SchoolResourcesPublicTab;
