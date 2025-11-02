import { useState, useEffect } from "react";
import { Download, Eye, Calendar, User, FileText, Search, Share2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import ResourcePreview from "./ResourcePreview";
import ResourceShare from "./ResourceShare";
import AdvancedFilters, { FilterOptions } from "./AdvancedFilters";
import type { ClassLevel, ResourceType } from "@/lib/constants";

interface Resource {
  id: string;
  title: string;
  class_level: string;
  resource_type: string;
  subject: string;
  term: string;
  source_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  thumbnail_path: string;
  created_at: string;
  download_count: number;
}

interface ResourceListProps {
  classLevel: ClassLevel;
  resourceType: ResourceType;
  subject: string;
  term: string;
  searchQuery: string;
}

const ResourceList = ({ classLevel, resourceType, subject, term, searchQuery }: ResourceListProps) => {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [user, setUser] = useState<any>(null);
  const [filters, setFilters] = useState<FilterOptions>({});
  const [examBoards, setExamBoards] = useState<{ id: string; board_name: string }[]>([]);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    checkUser();
    loadExamBoards();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };

  const loadExamBoards = async () => {
    const { data } = await supabase
      .from('exam_boards')
      .select('id, board_name')
      .eq('is_verified', true);
    
    if (data) {
      setExamBoards(data);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [classLevel, resourceType, subject, term, searchQuery, filters]);

  const fetchResources = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('resources')
        .select('*')
        .eq('class_level', classLevel)
        .eq('resource_type', resourceType)
        .eq('subject', subject)
        .eq('term', term)
        .eq('status', 'approved');

      if (searchQuery.trim()) {
        query = query.ilike('title', `%${searchQuery}%`);
      }

      // Apply advanced filters
      if (filters.fileType) {
        query = query.eq('file_type', filters.fileType);
      }

      if (filters.examBoardId) {
        query = query.eq('exam_board_id', filters.examBoardId);
      }

      if (filters.dateRange) {
        const now = new Date();
        let startDate = new Date();
        
        switch (filters.dateRange) {
          case 'today':
            startDate.setHours(0, 0, 0, 0);
            break;
          case 'week':
            startDate.setDate(now.getDate() - 7);
            break;
          case 'month':
            startDate.setDate(now.getDate() - 30);
            break;
          case 'year':
            startDate.setFullYear(now.getFullYear() - 1);
            break;
        }
        
        if (filters.dateRange !== 'all') {
          query = query.gte('created_at', startDate.toISOString());
        }
      }

      // Apply sorting
      switch (filters.sortBy) {
        case 'oldest':
          query = query.order('created_at', { ascending: true });
          break;
        case 'most_downloaded':
          query = query.order('download_count', { ascending: false });
          break;
        case 'title_asc':
          query = query.order('title', { ascending: true });
          break;
        case 'title_desc':
          query = query.order('title', { ascending: false });
          break;
        default:
          query = query.order('created_at', { ascending: false });
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      setResources(data || []);
    } catch (error) {
      console.error('Error fetching resources:', error);
      toast({
        title: "Error",
        description: "Failed to load resources. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (resource: Resource) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to download resources.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    try {
      // Call the edge function for watermarked download
      const { data, error } = await supabase.functions.invoke('download-resource', {
        body: { resourceId: resource.id }
      });

      if (error) {
        // Check for specific error messages
        if (error.message?.includes('Download limit reached')) {
          toast({
            title: "Download Limit Reached",
            description: "You have reached the maximum number of downloads for this resource.",
            variant: "destructive",
          });
          return;
        }
        throw error;
      }

      // Create blob from response and download with proper mime and extension
      const pathName = (resource.file_path || '').split('/').pop() || '';
      const ext = pathName.includes('.') ? (pathName.split('.').pop() || '').toLowerCase() : '';
      const titleHasExt = /\.[A-Za-z0-9]+$/.test(resource.title || '');
      const fileName = titleHasExt ? resource.title : (ext ? `${resource.title}.${ext}` : resource.title);

      const mimeMap: Record<string, string> = {
        pdf: 'application/pdf',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ppt: 'application/vnd.ms-powerpoint',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        csv: 'text/csv',
        txt: 'text/plain',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        gif: 'image/gif',
        zip: 'application/zip',
      };

      const mime = resource.file_type || mimeMap[ext] || 'application/octet-stream';
      const blob = data instanceof Blob ? data : new Blob([data as any], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // Update local state
      setResources(prev => 
        prev.map(r => 
          r.id === resource.id 
            ? { ...r, download_count: r.download_count + 1 }
            : r
        )
      );

      toast({
        title: "Downloaded",
        description: resource.file_type === 'application/pdf' 
          ? `${resource.title} has been downloaded with your license information.`
          : `${resource.title} has been downloaded.`,
      });
    } catch (error) {
      console.error('Error downloading resource:', error);
      toast({
        title: "Download Error",
        description: "Failed to download the resource. Please try again.",
        variant: "destructive",
      });
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const handlePreview = (resource: Resource) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to view resources.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }
    setSelectedResource(resource);
  };

  if (selectedResource) {
    return (
      <ResourcePreview
        resource={selectedResource}
        onClose={() => setSelectedResource(null)}
        onDownload={() => handleDownload(selectedResource)}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <span className="ml-2 text-muted-foreground">Loading resources...</span>
      </div>
    );
  }

  if (resources.length === 0) {
    return (
      <div className="text-center py-12">
        <Search className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-medium text-muted-foreground mb-2">
          {searchQuery ? "No matching resources found" : "No resources available"}
        </h3>
        <p className="text-muted-foreground">
          {searchQuery 
            ? `No resources found matching "${searchQuery}"`
            : `Be the first to upload resources for ${subject}`
          }
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-foreground">
            {resources.length} resource{resources.length !== 1 ? 's' : ''} found
          </h3>
        </div>
        <AdvancedFilters 
          onFiltersChange={setFilters}
          examBoards={examBoards}
        />
      </div>

      <div className="grid gap-6">
        {resources.map((resource) => (
          <Card key={resource.id} className="shadow-card hover:shadow-elegant transition-all duration-300 border-border/50">
            <CardHeader className="bg-gradient-to-r from-card to-muted/10 rounded-t-lg">
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <CardTitle className="text-lg text-foreground">{resource.title}</CardTitle>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>Uploaded {formatDate(resource.created_at)}</span>
                    {resource.source_name && (
                      <>
                        <span>•</span>
                        <User className="h-4 w-4" />
                        <span>{resource.source_name}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge variant="outline" className="border-primary/30 text-primary">
                    {resource.file_type?.toUpperCase() || 'FILE'}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatFileSize(resource.file_size || 0)}
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Download className="h-4 w-4" />
                  <span>{resource.download_count} downloads</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePreview(resource)}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    Preview
                  </Button>
                  <ResourceShare resource={resource} />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDownload(resource)}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default ResourceList;