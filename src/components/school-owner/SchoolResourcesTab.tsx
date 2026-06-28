import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Search, FileText, Trash2, Upload, Download, Eye } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2, deleteFromR2, getR2OrSignedUrl } from '@/lib/r2';
import { toast } from 'sonner';

interface SchoolClass { id: string; name: string; }

interface Resource {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_id: string | null;
  class_name: string | null;
  resource_type: string;
  file_path: string | null;
  is_free: boolean;
  is_public: boolean;
  price: number;
  download_count: number;
  created_at: string;
}

interface Props { schoolId: string; }

const RESOURCE_TYPES = ['notes', 'homework', 'holiday_package', 'exam', 'quiz', 'syllabus', 'other'];

export const SchoolResourcesTab = ({ schoolId }: Props) => {
  const [resources, setResources] = useState<Resource[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', subject: '', class_id: '',
    resource_type: 'notes', is_free: true, is_public: false, price: 0,
  });

  useEffect(() => { fetchData(); }, [schoolId]);

  const fetchData = async () => {
    setLoading(true);
    const [resRes, classesRes] = await Promise.all([
      supabase.from('school_resources').select('*').eq('school_id', schoolId).order('created_at', { ascending: false }),
      supabase.from('school_classes').select('id, name').eq('school_id', schoolId).order('name'),
    ]);
    setResources((resRes.data as Resource[]) || []);
    setClasses((classesRes.data as SchoolClass[]) || []);
    setLoading(false);
  };

  const uploadResource = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    setUploading(true);

    let filePath: string | null = null;
    let fileSize: number | null = null;

    if (file) {
      try {
        const ext = file.name.split('.').pop();
        const path = `${schoolId}/${Date.now()}.${ext}`;
        await uploadToR2('school-resources', path, file, file.type);
        filePath = path;
        fileSize = file.size;
      } catch (err) {
        toast.error('File upload failed'); setUploading(false); return;
      }
    }


    const selectedClass = classes.find(c => c.id === form.class_id);
    const { error } = await supabase.from('school_resources').insert({
      school_id: schoolId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      subject: form.subject.trim() || null,
      class_id: form.class_id || null,
      class_name: selectedClass?.name || null,
      resource_type: form.resource_type,
      file_path: filePath,
      file_size: fileSize,
      is_free: form.is_free,
      is_public: form.is_public,
      price: form.is_free ? 0 : form.price,
    });

    if (error) { toast.error('Failed to save resource'); setUploading(false); return; }
    toast.success('Resource added');
    setForm({ title: '', description: '', subject: '', class_id: '', resource_type: 'notes', is_free: true, is_public: false, price: 0 });
    setFile(null);
    setShowAdd(false);
    setUploading(false);
    fetchData();
  };

  const deleteResource = async (id: string, filePath: string | null) => {
    if (filePath) await deleteFromR2('school-resources', filePath);
    const { error } = await supabase.from('school_resources').delete().eq('id', id);
    if (error) toast.error('Failed to delete');
    else { toast.success('Resource deleted'); fetchData(); }
  };

  const openFile = async (path: string) => {
    try {
      const url = await getR2OrSignedUrl('school-resources', path, 3600);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Failed to open file');
    }
  };

  const filtered = resources.filter(r => {
    const matchSearch = r.title.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === 'all' || r.resource_type === filterType;
    return matchSearch && matchType;
  });

  const typeEmoji = (t: string) => {
    const map: Record<string, string> = { notes: '📒', homework: '📝', holiday_package: '📦', exam: '📋', quiz: '❓', syllabus: '📚', other: '📄' };
    return map[t] || '📄';
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Resources ({resources.length})</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Resource</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Add Resource</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Title *</Label>
                <Input placeholder="Resource title" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea placeholder="Brief description" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Type</Label>
                  <Select value={form.resource_type} onValueChange={v => setForm(p => ({ ...p, resource_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RESOURCE_TYPES.map(t => <SelectItem key={t} value={t}>{t.replace('_', ' ')}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Input placeholder="e.g. Mathematics" value={form.subject} onChange={e => setForm(p => ({ ...p, subject: e.target.value }))} />
                </div>
              </div>
              <div>
                <Label>Class</Label>
                <Select value={form.class_id} onValueChange={v => setForm(p => ({ ...p, class_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>File</Label>
                <Input type="file" onChange={e => setFile(e.target.files?.[0] || null)} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Free Resource</Label>
                <Switch checked={form.is_free} onCheckedChange={v => setForm(p => ({ ...p, is_free: v, price: v ? 0 : p.price }))} />
              </div>
              {!form.is_free && (
                <div>
                  <Label>Price (UGX)</Label>
                  <Input type="number" min={0} value={form.price} onChange={e => setForm(p => ({ ...p, price: Number(e.target.value) }))} />
                </div>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <Label>Public (visible to all users)</Label>
                  <p className="text-xs text-muted-foreground">If off, only registered learners can see it</p>
                </div>
                <Switch checked={form.is_public} onCheckedChange={v => setForm(p => ({ ...p, is_public: v }))} />
              </div>
              <Button onClick={uploadResource} className="w-full" disabled={uploading}>
                {uploading ? 'Uploading...' : 'Add Resource'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search resources..." className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {RESOURCE_TYPES.map(t => <SelectItem key={t} value={t}>{t.replace('_', ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">{resources.length === 0 ? 'No resources yet. Upload notes, homework, or exams.' : 'No resources match your filter.'}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(res => (
            <Card key={res.id}>
              <CardContent className="py-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>{typeEmoji(res.resource_type)}</span>
                      <span className="font-medium text-sm">{res.title}</span>
                      {res.is_free ? (
                        <Badge variant="secondary" className="text-[10px]">Free</Badge>
                      ) : (
                        <Badge className="text-[10px]">UGX {res.price}</Badge>
                      )}
                      {res.is_public && <Badge variant="outline" className="text-[10px]">Public</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {res.subject && <span>{res.subject}</span>}
                      {res.class_name && <span> • {res.class_name}</span>}
                      <span> • {res.download_count} downloads</span>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {res.file_path && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                        <a href={getFileUrl(res.file_path)} target="_blank" rel="noopener noreferrer">
                          <Eye className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteResource(res.id, res.file_path)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
