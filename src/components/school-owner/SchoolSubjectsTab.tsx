import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2, BookOpen } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SchoolSubject {
  id: string;
  school_id: string;
  name: string;
  icon: string | null;
  display_order: number;
  is_active: boolean;
  source?: string | null;
  created_at: string;
}

interface Props {
  schoolId: string;
}

export const SchoolSubjectsTab = ({ schoolId }: Props) => {
  const [subjects, setSubjects] = useState<SchoolSubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', icon: '', display_order: '', is_active: true });

  useEffect(() => {
    fetchSubjects();
  }, [schoolId]);

  const fetchSubjects = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('school_subjects')
      .select('*')
      .eq('school_id', schoolId)
      .order('display_order')
      .order('name');
    if (error) toast.error('Failed to load subjects');
    else setSubjects((data || []) as SchoolSubject[]);
    setLoading(false);
  };

  const addSubject = async () => {
    if (!form.name.trim()) { toast.error('Subject name is required'); return; }
    setSaving(true);
    const { error } = await supabase.from('school_subjects').insert({
      school_id: schoolId,
      name: form.name.trim(),
      icon: form.icon.trim() || null,
      display_order: form.display_order ? Number(form.display_order) : subjects.length,
      is_active: form.is_active,
      source: 'school',
    } as any);
    setSaving(false);
    if (error) { toast.error('Failed to add subject'); return; }
    toast.success('Subject added');
    setForm({ name: '', icon: '', display_order: '', is_active: true });
    setShowAdd(false);
    fetchSubjects();
  };

  const toggleActive = async (subject: SchoolSubject) => {
    const { error } = await supabase
      .from('school_subjects')
      .update({ is_active: !subject.is_active })
      .eq('id', subject.id);
    if (error) toast.error('Failed to update subject');
    else fetchSubjects();
  };

  const deleteSubject = async (id: string) => {
    const { error } = await supabase.from('school_subjects').delete().eq('id', id);
    if (error) toast.error('Failed to delete subject');
    else { toast.success('Subject deleted'); fetchSubjects(); }
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Subjects</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Subject</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add New Subject</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Subject Name *</Label>
                <Input placeholder="e.g. Mathematics" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <Label>Icon (optional)</Label>
                <Input placeholder="e.g. 📐" value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} />
              </div>
              <div>
                <Label>Display Order (optional)</Label>
                <Input type="number" placeholder="0" value={form.display_order} onChange={e => setForm(p => ({ ...p, display_order: e.target.value }))} />
              </div>
              <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                <Label className="mb-0">Active</Label>
                <Switch checked={form.is_active} onCheckedChange={v => setForm(p => ({ ...p, is_active: v }))} />
              </div>
              <Button onClick={addSubject} disabled={saving} className="w-full">
                {saving ? 'Adding…' : 'Add Subject'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : subjects.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No subjects yet. Add your first subject.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map(subject => (
            <Card key={subject.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between gap-2">
                  <span className="truncate flex items-center gap-1">
                    {subject.icon ? `${subject.icon} ` : ''}{subject.name}
                    {subject.source === 'school' && (
                      <span className="text-[10px] font-normal rounded bg-muted px-1 py-0.5 text-muted-foreground">School</span>
                    )}
                  </span>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive shrink-0" onClick={() => deleteSubject(subject.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">Order: {subject.display_order}</p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{subject.is_active ? 'Active' : 'Hidden'}</span>
                  <Switch checked={subject.is_active} onCheckedChange={() => toggleActive(subject)} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
