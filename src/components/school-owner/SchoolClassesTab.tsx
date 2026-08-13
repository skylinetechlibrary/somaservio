import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, BookOpen } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SchoolClass {
  id: string;
  school_id: string;
  name: string;
  level: string | null;
  stream: string | null;
  streams: string[] | null;
  subject_ids: string[] | null;
  description: string | null;
  created_at: string;
}

interface SchoolSubject { id: string; name: string; }

interface Props {
  schoolId: string;
  schoolCategory?: string | null;
}

const CATEGORY_LEVEL_LABEL: Record<string, string> = {
  nursery: 'Nursery',
  primary: 'Primary',
  secondary: 'Secondary',
};

const MIXED_LEVELS = ['Nursery', 'Primary', 'Secondary'];

export const SchoolClassesTab = ({ schoolId, schoolCategory }: Props) => {
  const category = (schoolCategory || '').toLowerCase();
  const isMixed = category === 'mixed' || !CATEGORY_LEVEL_LABEL[category];
  const autoLevel = CATEGORY_LEVEL_LABEL[category] ?? '';

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [subjects, setSubjects] = useState<SchoolSubject[]>([]);
  const [form, setForm] = useState({ name: '', level: autoLevel, stream: '', description: '', subject_ids: [] as string[] });

  const toggleSubject = (id: string) => setForm(p => ({
    ...p,
    subject_ids: p.subject_ids.includes(id) ? p.subject_ids.filter(s => s !== id) : [...p.subject_ids, id],
  }));

  const parseStreams = (value: string) => value.split(',').map(s => s.trim()).filter(Boolean);

  useEffect(() => {
    setForm(prev => ({ ...prev, level: isMixed ? prev.level : autoLevel }));
  }, [autoLevel, isMixed]);

  useEffect(() => {
    fetchClasses();
    fetchSubjects();
  }, [schoolId]);

  const fetchSubjects = async () => {
    const { data } = await supabase
      .from('school_subjects')
      .select('id, name')
      .eq('school_id', schoolId)
      .eq('is_active', true)
      .order('display_order')
      .order('name');
    setSubjects((data as SchoolSubject[]) || []);
  };

  const fetchClasses = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('school_classes')
      .select('*')
      .eq('school_id', schoolId)
      .order('name');
    if (error) { toast.error('Failed to load classes'); }
    else setClasses((data as unknown as SchoolClass[]) || []);
    setLoading(false);
  };

  const addClass = async () => {
    if (!form.name.trim()) { toast.error('Class name is required'); return; }
    const streams = parseStreams(form.stream);
    const { error } = await (supabase.from('school_classes') as any).insert({
      school_id: schoolId,
      name: form.name.trim(),
      level: (isMixed ? form.level : autoLevel).trim() || null,
      stream: streams[0] || null,
      streams,
      subject_ids: form.subject_ids,
      description: form.description.trim() || null,
    });
    if (error) { toast.error('Failed to add class'); return; }
    toast.success('Class added');
    setForm({ name: '', level: autoLevel, stream: '', description: '', subject_ids: [] });
    setShowAdd(false);
    fetchClasses();
  };

  const deleteClass = async (id: string) => {
    const { error } = await supabase.from('school_classes').delete().eq('id', id);
    if (error) toast.error('Failed to delete class');
    else { toast.success('Class deleted'); fetchClasses(); }
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Classes</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Class</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add New Class</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Class Name *</Label>
                <Input placeholder="e.g. P1, S1, Baby Class" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <Label>Level</Label>
                {isMixed ? (
                  <Select value={form.level} onValueChange={v => setForm(p => ({ ...p, level: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
                    <SelectContent>
                      {MIXED_LEVELS.map(l => (<SelectItem key={l} value={l}>{l}</SelectItem>))}
                    </SelectContent>
                  </Select>
                ) : (
                  <>
                    <Input value={autoLevel} readOnly disabled />
                    <p className="text-xs text-muted-foreground mt-1">Set automatically from your school level.</p>
                  </>
                )}
              </div>
              <div>
                <Label>Streams (optional)</Label>
                <Input placeholder="e.g. East, West, Blue" value={form.stream} onChange={e => setForm(p => ({ ...p, stream: e.target.value }))} />
                <p className="text-xs text-muted-foreground mt-1">Separate multiple streams with commas.</p>
              </div>
              <div>
                <Label>Subjects taught in this class</Label>
                {subjects.length === 0 ? (
                  <p className="text-xs text-muted-foreground mt-1">No subjects yet. Add subjects in the Subjects page first.</p>
                ) : (
                  <div className="mt-1 max-h-40 overflow-y-auto rounded-md border border-border p-2 grid grid-cols-2 gap-2">
                    {subjects.map(s => (
                      <label key={s.id} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={form.subject_ids.includes(s.id)} onCheckedChange={() => toggleSubject(s.id)} />
                        <span className="truncate">{s.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Label>Description</Label>
                <Input placeholder="Optional description" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
              </div>
              <Button onClick={addClass} className="w-full">Add Class</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : classes.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No classes yet. Add your first class to organize learners.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map(cls => (
            <Card key={cls.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between">
                  {cls.name}
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteClass(cls.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {cls.level && <p className="text-xs text-muted-foreground">Level: {cls.level}</p>}
                {(cls.streams?.length ? cls.streams : cls.stream ? [cls.stream] : []).length > 0 && (
                  <p className="text-xs text-muted-foreground">Streams: {(cls.streams?.length ? cls.streams : [cls.stream!]).join(', ')}</p>
                )}
                {cls.subject_ids && cls.subject_ids.length > 0 && (
                  <p className="text-xs text-muted-foreground">Subjects: {subjects.filter(s => cls.subject_ids!.includes(s.id)).map(s => s.name).join(', ') || cls.subject_ids.length}</p>
                )}
                {cls.description && <p className="text-xs text-muted-foreground mt-1">{cls.description}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
