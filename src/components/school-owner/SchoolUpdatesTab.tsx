import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Plus, Trash2, Calendar, Upload, Loader2, X, Pencil } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import type { SchoolUpdate } from '@/components/schools/types';
import { uploadToR2, deleteFromR2 } from '@/lib/r2';
import { HeroBannerEditor } from '@/components/school-owner/HeroBannerEditor';

interface SchoolUpdatesTabProps {
  schoolId: string;
}

export const SchoolUpdatesTab = ({ schoolId }: SchoolUpdatesTabProps) => {
  const [updates, setUpdates] = useState<SchoolUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [existingImagePath, setExistingImagePath] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    update_type: 'announcement',
    event_date: '',
    event_time: '',
    event_location: '',
    is_published: true,
  });

  useEffect(() => {
    fetchUpdates();
  }, [schoolId]);

  const fetchUpdates = async () => {
    try {
      const { data, error } = await supabase
        .from('school_updates')
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUpdates(data as SchoolUpdate[]);
    } catch (err) {
      console.error('Error fetching updates:', err);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ title: '', content: '', update_type: 'announcement', event_date: '', event_time: '', event_location: '', is_published: true });
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setEditingId(null);
    setExistingImageUrl(null);
    setExistingImagePath(null);
    setRemoveExistingImage(false);
  };

  const openEdit = (u: SchoolUpdate) => {
    setEditingId(u.id);
    setFormData({
      title: u.title,
      content: u.content,
      update_type: u.update_type,
      event_date: u.event_date ? u.event_date.slice(0, 10) : '',
      event_time: (u as any).event_time || '',
      event_location: (u as any).event_location || '',
      is_published: u.is_published,
    });
    setExistingImageUrl(u.image_url || null);
    setExistingImagePath((u as any).image_path || null);
    setRemoveExistingImage(false);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setShowAddDialog(true);
  };

  const onPickImage = (file: File | null) => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    if (!file) { setImageFile(null); setImagePreview(null); return; }
    if (!file.type.startsWith('image/')) { toast.error('Please choose an image'); return; }
    if (file.size > 8 * 1024 * 1024) { toast.error('Image must be under 8MB'); return; }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.content) {
      toast.error('Title and content are required');
      return;
    }

    setSaving(true);
    try {
      let image_url: string | null = editingId ? existingImageUrl : null;
      let image_path: string | null = editingId ? existingImagePath : null;
      let oldPathToDelete: string | null = null;

      if (imageFile) {
        setUploadingImage(true);
        const safe = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${schoolId}/updates/${Date.now()}-${safe}`;
        const { publicUrl } = await uploadToR2('school-media', path, imageFile, imageFile.type);
        if (editingId && existingImagePath) oldPathToDelete = existingImagePath;
        image_url = publicUrl;
        image_path = path;
        setUploadingImage(false);
      } else if (editingId && removeExistingImage) {
        if (existingImagePath) oldPathToDelete = existingImagePath;
        image_url = null;
        image_path = null;
      }

      const payload = {
        title: formData.title,
        content: formData.content,
        update_type: formData.update_type,
        event_date: formData.event_date || null,
        event_time: formData.update_type === 'event' ? (formData.event_time || null) : null,
        event_location: formData.update_type === 'event' ? (formData.event_location || null) : null,
        is_published: formData.is_published,
        image_url,
        image_path,
      };

      if (editingId) {
        const { error } = await supabase
          .from('school_updates')
          .update(payload as any)
          .eq('id', editingId);
        if (error) throw error;
        toast.success('Update saved');
      } else {
        const { error } = await supabase
          .from('school_updates')
          .insert({ school_id: schoolId, ...payload } as any);
        if (error) throw error;
        toast.success('Update posted');
      }

      if (oldPathToDelete) deleteFromR2('school-media', oldPathToDelete).catch(() => {});

      setShowAddDialog(false);
      resetForm();
      fetchUpdates();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save update');
    } finally {
      setSaving(false);
      setUploadingImage(false);
    }
  };

  const handleDelete = async (updateId: string) => {
    if (!confirm('Delete this update?')) return;

    try {
      const target = updates.find(u => u.id === updateId) as any;
      const { error } = await supabase
        .from('school_updates')
        .delete()
        .eq('id', updateId);

      if (error) throw error;
      if (target?.image_path) deleteFromR2('school-media', target.image_path).catch(() => {});
      toast.success('Update deleted');
      fetchUpdates();
    } catch (err) {
      toast.error('Failed to delete update');
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'event': return 'bg-blue-500';
      case 'announcement': return 'bg-green-500';
      case 'news': return 'bg-purple-500';
      case 'achievement': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <HeroBannerEditor schoolId={schoolId} page="updates" pageLabel="Updates" />
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">School Updates</h2>
        <Dialog open={showAddDialog} onOpenChange={(o) => { setShowAddDialog(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Post Update
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[95vh] overflow-hidden flex flex-col">
            <form onSubmit={handleAdd} className="flex flex-col h-full overflow-hidden">
              <DialogHeader className="shrink-0">
                <DialogTitle>{editingId ? 'Edit Update' : 'Post Update'}</DialogTitle>
              </DialogHeader>
              <div className="flex-1 overflow-y-auto min-h-0 space-y-4 pr-1 py-1">
                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="update_type">Type</Label>
                  <Select
                    value={formData.update_type}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, update_type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="announcement">Announcement</SelectItem>
                      <SelectItem value="event">Event</SelectItem>
                      <SelectItem value="achievement">Achievement</SelectItem>
                      <SelectItem value="notice">Notice</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {formData.update_type === 'event' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="event_date">Event Date</Label>
                      <Input
                        id="event_date"
                        type="date"
                        value={formData.event_date}
                        onChange={(e) => setFormData(prev => ({ ...prev, event_date: e.target.value }))}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="event_time">Time</Label>
                        <Input
                          id="event_time"
                          placeholder="8:00 AM – 1:00 PM"
                          value={formData.event_time}
                          onChange={(e) => setFormData(prev => ({ ...prev, event_time: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="event_location">Location</Label>
                        <Input
                          id="event_location"
                          placeholder="School Playground"
                          value={formData.event_location}
                          onChange={(e) => setFormData(prev => ({ ...prev, event_location: e.target.value }))}
                        />
                      </div>
                    </div>
                  </>
                )}
                <div className="space-y-2">
                  <Label htmlFor="content">Content *</Label>
                  <Textarea
                    id="content"
                    value={formData.content}
                    onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
                    rows={4}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Thumbnail / Image (optional)</Label>
                  {imagePreview ? (
                    <div className="relative rounded-lg overflow-hidden border">
                      <img src={imagePreview} alt="" className="w-full max-h-52 object-cover" />
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className="absolute top-2 right-2 h-7 w-7"
                        onClick={() => onPickImage(null)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : editingId && existingImageUrl && !removeExistingImage ? (
                    <div className="relative rounded-lg overflow-hidden border">
                      <img src={existingImageUrl} alt="" className="w-full max-h-52 object-cover" />
                      <div className="absolute top-2 right-2 flex gap-2">
                        <Label
                          htmlFor="update-image"
                          className="h-7 px-2 inline-flex items-center rounded-md bg-secondary text-secondary-foreground text-xs cursor-pointer hover:opacity-90"
                        >
                          Replace
                        </Label>
                        <Button
                          type="button"
                          size="icon"
                          variant="secondary"
                          className="h-7 w-7"
                          onClick={() => setRemoveExistingImage(true)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Label
                      htmlFor="update-image"
                      className="flex flex-col items-center justify-center gap-1 h-28 rounded-lg border-2 border-dashed cursor-pointer hover:bg-muted/40"
                    >
                      <Upload className="h-5 w-5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Upload update thumbnail</span>
                    </Label>
                  )}
                  <input
                    id="update-image"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => { onPickImage(e.target.files?.[0] ?? null); setRemoveExistingImage(false); e.target.value = ''; }}
                  />
                </div>
              </div>
              <DialogFooter className="shrink-0 pt-2">
                <Button type="submit" disabled={saving || uploadingImage} className="w-full sm:w-auto">
                  {uploadingImage ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Uploading image…</> : saving ? 'Saving...' : editingId ? 'Save Changes' : 'Post Update'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : updates.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No updates posted yet. Share news, events, and announcements with your followers.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {updates.map((update) => (
            <Card key={update.id} className="overflow-hidden">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start gap-3">
                  {update.image_url && (
                    <img
                      src={update.image_url}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-lg object-cover sm:h-20 sm:w-20"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className={`${getTypeColor(update.update_type)} text-white text-[10px] capitalize`}>
                        {update.update_type}
                      </Badge>
                      {update.event_date && (
                        <span className="flex items-center text-[11px] font-semibold text-primary">
                          <Calendar className="mr-1 h-3 w-3" />
                          {format(new Date(update.event_date), 'MMM d, yyyy')}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold leading-snug break-words sm:text-base">{update.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground sm:text-sm">{update.content}</p>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Posted {format(new Date(update.created_at), 'MMM d, yyyy')}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-end gap-2 border-t pt-2 sm:mt-2 sm:border-0 sm:pt-0">
                  <Button variant="outline" size="sm" onClick={() => openEdit(update)} className="h-8 gap-1 text-xs">
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(update.id)}
                    className="h-8 w-8 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

      )}
    </div>
  );
};
