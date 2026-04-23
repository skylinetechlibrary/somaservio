import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Trash2, ImageIcon, Video, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { SchoolMedia } from '@/components/schools/types';

interface SchoolMediaTabProps {
  schoolId: string;
}

export const SchoolMediaTab = ({ schoolId }: SchoolMediaTabProps) => {
  const [media, setMedia] = useState<SchoolMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    url: '',
    media_type: 'image',
    event_name: '',
    description: '',
  });

  useEffect(() => {
    fetchMedia();
  }, [schoolId]);

  const fetchMedia = async () => {
    try {
      const { data, error } = await supabase
        .from('school_media')
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMedia(data as SchoolMedia[]);
    } catch (err) {
      console.error('Error fetching media:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.url || !formData.media_type) {
      toast.error('URL and media type are required');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('school_media')
        .insert({
          school_id: schoolId,
          title: formData.title || null,
          url: formData.url,
          media_type: formData.media_type,
          event_name: formData.event_name || null,
          description: formData.description || null,
        });

      if (error) throw error;
      toast.success('Media added');
      setShowAddDialog(false);
      setFormData({ title: '', url: '', media_type: 'image', event_name: '', description: '' });
      fetchMedia();
    } catch (err) {
      toast.error('Failed to add media');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (mediaId: string) => {
    if (!confirm('Delete this media?')) return;

    try {
      const { error } = await supabase
        .from('school_media')
        .delete()
        .eq('id', mediaId);

      if (error) throw error;
      toast.success('Media deleted');
      fetchMedia();
    } catch (err) {
      toast.error('Failed to delete media');
    }
  };

  const getMediaIcon = (type: string) => {
    switch (type) {
      case 'video': return <Video className="h-8 w-8" />;
      case 'document': return <FileText className="h-8 w-8" />;
      default: return <ImageIcon className="h-8 w-8" />;
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Media Gallery</h2>
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Add Media
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Media</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="media_type">Media Type *</Label>
                <Select 
                  value={formData.media_type}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, media_type: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="image">Image</SelectItem>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="document">Document</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="url">URL *</Label>
                <Input
                  id="url"
                  value={formData.url}
                  onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                  placeholder="https://..."
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="event_name">Event Name</Label>
                <Input
                  id="event_name"
                  value={formData.event_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, event_name: e.target.value }))}
                  placeholder="e.g., Sports Day 2024"
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? 'Adding...' : 'Add Media'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : media.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No media added yet. Add photos, videos, and documents to showcase your school.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {media.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="relative aspect-square bg-muted">
                {item.media_type === 'photo' ? (
                  <img 
                    src={item.url} 
                    alt={item.title || 'School media'} 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    {getMediaIcon(item.media_type)}
                  </div>
                )}
                <Button 
                  variant="destructive" 
                  size="icon"
                  onClick={() => handleDelete(item.id)}
                  className="absolute top-2 right-2 h-8 w-8"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              {(item.title || item.event_name) && (
                <CardContent className="p-2">
                  <p className="text-xs font-medium truncate">{item.title}</p>
                  {item.event_name && (
                    <p className="text-xs text-muted-foreground truncate">{item.event_name}</p>
                  )}
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
