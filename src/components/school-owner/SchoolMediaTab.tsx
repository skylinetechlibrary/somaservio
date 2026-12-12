import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Trash2, ImageIcon, Video, Upload, Link as LinkIcon, Pencil, Star, Heart, Forward as Share2, Eye, Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { startR2Upload } from '@/lib/r2-upload';
import { r2PublicUrl, deleteFromR2 } from '@/lib/r2';
import { MEMO_CATEGORIES } from '@/components/schools/tabs/SchoolMemoTab';
import AnthemsManager from '@/components/anthems/AnthemsManager';
import type { SchoolMedia } from '@/components/schools/types';

interface SchoolMediaTabProps {
  schoolId: string;
  schoolName?: string;
}


interface FormState {
  media_type: 'photo' | 'video';
  category: string;
  album: string;
  title: string;
  description: string;
  url: string;
  image_path: string;
  cover_url: string;
  cover_path: string;
  event_name: string;
  event_date: string;
  class_id: string;
  tags: string;
  is_featured: boolean;
  is_public: boolean;
  is_downloadable: boolean;
  sort_order: number;
}

const emptyForm: FormState = {
  media_type: 'photo',
  category: 'others',
  album: '',
  title: '',
  description: '',
  url: '',
  image_path: '',
  cover_url: '',
  cover_path: '',
  event_name: '',
  event_date: '',
  class_id: '',
  tags: '',
  is_featured: false,
  is_public: true,
  is_downloadable: false,
  sort_order: 0,
};

export const SchoolMediaTab = ({ schoolId, schoolName }: SchoolMediaTabProps) => {
  const [media, setMedia] = useState<SchoolMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [uploadTab, setUploadTab] = useState<'upload' | 'link'>('upload');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  useEffect(() => { void fetchMedia(); }, [schoolId]);

  async function fetchMedia() {
    setLoading(true);
    const { data, error } = await supabase
      .from('school_media')
      .select('*')
      .eq('school_id', schoolId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (!error) setMedia((data ?? []) as SchoolMedia[]);
    setLoading(false);
  }

  const patch = (p: Partial<FormState>) => setForm((prev) => ({ ...prev, ...p }));

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setUploadTab('upload');
    setUploadPct(0);
  }

  function openCreate() {
    resetForm();
    setDialogOpen(true);
  }

  function openEdit(item: SchoolMedia) {
    setEditingId(item.id);
    setUploadTab(item.image_path ? 'upload' : 'link');
    setForm({
      media_type: (item.media_type as 'photo' | 'video') ?? 'photo',
      category: item.category || 'others',
      album: item.album ?? '',
      title: item.title ?? '',
      description: item.description ?? '',
      url: item.url ?? '',
      image_path: item.image_path ?? '',
      cover_url: item.cover_url ?? '',
      cover_path: '',
      event_name: item.event_name ?? '',
      event_date: item.event_date ?? '',
      class_id: item.class_id ?? '',
      tags: (item.tags ?? []).join(', '),
      is_featured: !!item.is_featured,
      is_public: item.is_public ?? true,
      is_downloadable: !!item.is_downloadable,
      sort_order: item.sort_order ?? 0,
    });
    setDialogOpen(true);
  }

  async function handleFileUpload(file: File, kind: 'main' | 'cover') {
    try {
      setUploading(true);
      setUploadPct(0);
      const ext = file.name.split('.').pop() || 'bin';
      const stamp = Date.now();
      const path = `${schoolId}/${kind}-${stamp}.${ext}`;
      const handle = startR2Upload({
        bucket: 'school-media',
        path,
        file,
        contentType: file.type,
        onProgress: (p) => setUploadPct(p.percent),
      });
      const { path: uploadedPath } = await handle.promise;
      const publicUrl = r2PublicUrl('school-media', uploadedPath);
      if (kind === 'main') {
        patch({ image_path: uploadedPath, url: publicUrl });
      } else {
        patch({ cover_path: uploadedPath, cover_url: publicUrl });
      }
      toast.success(`${kind === 'main' ? 'File' : 'Cover'} uploaded`);
    } catch (e: any) {
      toast.error(e?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.url) { toast.error('Upload a file or paste a link first'); return; }
    setSaving(true);
    try {
      const payload = {
        school_id: schoolId,
        media_type: form.media_type,
        category: form.category,
        album: form.album || null,
        title: form.title || null,
        description: form.description || null,
        url: form.url,
        image_path: form.image_path || null,
        cover_url: form.cover_url || null,
        event_name: form.event_name || null,
        event_date: form.event_date || null,
        class_id: form.class_id || null,
        tags: form.tags
          ? form.tags.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
        is_featured: form.is_featured,
        is_public: form.is_public,
        is_downloadable: form.is_downloadable,
        sort_order: Number(form.sort_order) || 0,
      };
      if (editingId) {
        const { error } = await supabase.from('school_media').update(payload).eq('id', editingId);
        if (error) throw error;
        toast.success('Media updated');
      } else {
        const { error } = await supabase.from('school_media').insert(payload);
        if (error) throw error;
        toast.success('Media added');
      }
      setDialogOpen(false);
      resetForm();
      void fetchMedia();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save media');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: SchoolMedia) {
    if (!confirm('Delete this media?')) return;
    try {
      const { error } = await supabase.from('school_media').delete().eq('id', item.id);
      if (error) throw error;
      if (item.image_path) {
        deleteFromR2('school-media', item.image_path).catch(() => {});
      }
      toast.success('Media deleted');
      void fetchMedia();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed');
    }
  }

  const grid = useMemo(() => media, [media]);

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Media Gallery</h2>
          <p className="text-xs text-muted-foreground">Everything here appears on the school's public Memo page.</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4 mr-1" /> Add Media
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0">
            <DialogHeader className="px-6 pt-6 pb-3 border-b">
              <DialogTitle>{editingId ? 'Edit Media' : 'Add Media'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                {/* Source: upload OR link */}
                <Tabs value={uploadTab} onValueChange={(v) => setUploadTab(v as any)}>
                  <TabsList className="grid grid-cols-2 w-full">
                    <TabsTrigger value="upload"><Upload className="h-4 w-4 mr-1" /> Upload from device</TabsTrigger>
                    <TabsTrigger value="link"><LinkIcon className="h-4 w-4 mr-1" /> Paste link</TabsTrigger>
                  </TabsList>
                  <TabsContent value="upload" className="pt-3 space-y-2">
                    <Input
                      type="file"
                      accept={form.media_type === 'video' ? 'video/*' : 'image/*'}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, 'main');
                      }}
                    />
                    {uploading && (
                      <div className="text-xs text-muted-foreground">Uploading… {uploadPct}%</div>
                    )}
                    {form.url && !uploading && (
                      <p className="text-xs text-emerald-600 truncate">Uploaded ✓</p>
                    )}
                  </TabsContent>
                  <TabsContent value="link" className="pt-3">
                    <Input
                      placeholder="https://... (image or video URL)"
                      value={form.url}
                      onChange={(e) => patch({ url: e.target.value, image_path: '' })}
                    />
                  </TabsContent>
                </Tabs>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Media type</Label>
                    <Select value={form.media_type} onValueChange={(v) => patch({ media_type: v as 'photo' | 'video' })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="photo">Photo</SelectItem>
                        <SelectItem value="video">Video</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <Select value={form.category} onValueChange={(v) => patch({ category: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MEMO_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Title</Label>
                  <Input value={form.title} onChange={(e) => patch({ title: e.target.value })} />
                </div>

                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Textarea rows={3} value={form.description} onChange={(e) => patch({ description: e.target.value })} />
                </div>

                <div className="space-y-1.5">
                  <Label>Event / Occasion</Label>
                  <Input value={form.event_name} onChange={(e) => patch({ event_name: e.target.value })} />
                </div>


                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Event date</Label>
                    <Input type="date" value={form.event_date} onChange={(e) => patch({ event_date: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>School class (optional)</Label>
                    <Input placeholder="e.g. p5, s3" value={form.class_id} onChange={(e) => patch({ class_id: e.target.value })} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Tags / keywords</Label>
                  <Input placeholder="comma, separated, tags" value={form.tags} onChange={(e) => patch({ tags: e.target.value })} />
                </div>

                {form.media_type === 'video' && (
                  <div className="space-y-1.5">
                    <Label>Thumbnail (recommended for videos)</Label>
                    <div className="flex gap-2">
                      <Input
                        type="file" accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleFileUpload(f, 'cover');
                        }}
                      />
                    </div>
                    {form.cover_url && (
                      <img src={form.cover_url} alt="cover" className="h-16 w-16 object-cover rounded-md border" />
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center justify-between rounded-md border px-3 py-2">
                    <div>
                      <Label className="text-sm">Public visibility</Label>
                      <p className="text-xs text-muted-foreground">Show on public Memo page</p>
                    </div>
                    <Switch checked={form.is_public} onCheckedChange={(v) => patch({ is_public: v })} />
                  </div>
                  <div className="flex items-center justify-between rounded-md border px-3 py-2">
                    <div>
                      <Label className="text-sm">Featured</Label>
                      <p className="text-xs text-muted-foreground">Highlight in gallery</p>
                    </div>
                    <Switch checked={form.is_featured} onCheckedChange={(v) => patch({ is_featured: v })} />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border px-3 py-2">
                  <div>
                    <Label className="text-sm">Allow downloads</Label>
                    <p className="text-xs text-muted-foreground">Let visitors download this file from the Memo page</p>
                  </div>
                  <Switch checked={form.is_downloadable} onCheckedChange={(v) => patch({ is_downloadable: v })} />
                </div>

                <div className="space-y-1.5">
                  <Label>Sort order</Label>
                  <Input
                    type="number" value={form.sort_order}
                    onChange={(e) => patch({ sort_order: Number(e.target.value) })}
                  />
                </div>
              </div>
              <DialogFooter className="px-6 py-3 border-t">
                <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving || uploading}>
                  {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add media'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-md bg-muted animate-pulse" />
          ))}
        </div>
      ) : grid.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No media added yet. Photos and videos you add here will appear on the public Memo page.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {grid.map((item) => (
            <Card key={item.id} className="overflow-hidden group">
              <div className="relative aspect-square bg-muted">
                {item.media_type === 'photo' ? (
                  <img src={item.cover_url || item.url} alt={item.title || 'School media'} className="w-full h-full object-cover" loading="lazy" />
                ) : item.cover_url ? (
                  <img src={item.cover_url} alt={item.title || 'Video cover'} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    <Video className="h-8 w-8" />
                  </div>
                )}
                {item.is_featured && (
                  <span className="absolute top-2 left-2 bg-amber-500 text-white text-[10px] uppercase font-semibold rounded px-1.5 py-0.5 flex items-center gap-1">
                    <Star className="h-3 w-3" /> Featured
                  </span>
                )}
                <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                  <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => openEdit(item)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="destructive" className="h-8 w-8" onClick={() => handleDelete(item)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <CardContent className="p-2 space-y-0.5">
                <p className="text-xs font-medium truncate">{item.title || 'Untitled'}</p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {(item.category || 'others').replace(/_/g, ' ')}
                </p>
                <div className="flex items-center gap-2.5 pt-1 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1" title="Likes">
                    <Heart className="h-3 w-3" /> {(item as any).likes_count ?? 0}
                  </span>
                  <span className="flex items-center gap-1" title="Shares">
                    <Share2 className="h-3 w-3" /> {(item as any).share_count ?? 0}
                  </span>
                  <span className="flex items-center gap-1" title={item.media_type === 'video' ? 'Plays' : 'Views'}>
                    <Eye className="h-3 w-3" /> {(item as any).view_count ?? 0}
                  </span>
                  <span className="flex items-center gap-1" title="Downloads">
                    <Download className="h-3 w-3" /> {(item as any).download_count ?? 0}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="pt-6 border-t">
        <h3 className="mb-3 text-base font-semibold">School Anthems</h3>
        <AnthemsManager schoolOnly schoolName={schoolName} />
      </div>
    </div>
  );
};

