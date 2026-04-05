import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Trash2, UserCog, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SchoolClass {
  id: string;
  name: string;
}

interface Teacher {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  subjects: string[];
  class_ids: string[];
  class_names: string[];
  status: string;
  created_at: string;
}

const COMMON_SUBJECTS = [
  'Mathematics', 'English', 'Science', 'Social Studies', 'Luganda',
  'Kiswahili', 'French', 'ICT', 'Christian Religious Education', 'Islamic Religious Education',
  'Physical Education', 'Art & Craft', 'Music', 'Agriculture', 'Biology',
  'Chemistry', 'Physics', 'Geography', 'History', 'Commerce',
  'Entrepreneurship', 'Literature', 'Fine Art',
];

interface Props {
  schoolId: string;
}

export const SchoolTeachersTab = ({ schoolId }: Props) => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    full_name: '', email: '', phone: '',
    subjects: [] as string[], class_ids: [] as string[],
  });
  const [customSubject, setCustomSubject] = useState('');

  useEffect(() => { fetchData(); }, [schoolId]);

  const fetchData = async () => {
    setLoading(true);
    const [teachersRes, classesRes] = await Promise.all([
      supabase.from('school_teachers').select('*').eq('school_id', schoolId).order('created_at', { ascending: false }),
      supabase.from('school_classes').select('id, name').eq('school_id', schoolId).order('name'),
    ]);
    setTeachers((teachersRes.data as Teacher[]) || []);
    setClasses((classesRes.data as SchoolClass[]) || []);
    setLoading(false);
  };

  const toggleSubject = (subject: string) => {
    setForm(p => ({
      ...p,
      subjects: p.subjects.includes(subject)
        ? p.subjects.filter(s => s !== subject)
        : [...p.subjects, subject],
    }));
  };

  const addCustomSubject = () => {
    if (customSubject.trim() && !form.subjects.includes(customSubject.trim())) {
      setForm(p => ({ ...p, subjects: [...p.subjects, customSubject.trim()] }));
      setCustomSubject('');
    }
  };

  const toggleClass = (classId: string) => {
    setForm(p => ({
      ...p,
      class_ids: p.class_ids.includes(classId)
        ? p.class_ids.filter(c => c !== classId)
        : [...p.class_ids, classId],
    }));
  };

  const addTeacher = async () => {
    if (!form.full_name.trim()) { toast.error('Full name is required'); return; }

    const selectedClassNames = classes.filter(c => form.class_ids.includes(c.id)).map(c => c.name);

    const { error } = await supabase.from('school_teachers').insert({
      school_id: schoolId,
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      subjects: form.subjects,
      class_ids: form.class_ids,
      class_names: selectedClassNames,
    });

    if (error) { toast.error('Failed to add teacher'); return; }
    toast.success('Teacher added');
    setForm({ full_name: '', email: '', phone: '', subjects: [], class_ids: [] });
    setShowAdd(false);
    fetchData();
  };

  const deleteTeacher = async (id: string) => {
    const { error } = await supabase.from('school_teachers').delete().eq('id', id);
    if (error) toast.error('Failed to remove teacher');
    else { toast.success('Teacher removed'); fetchData(); }
  };

  const filtered = teachers.filter(t =>
    t.full_name.toLowerCase().includes(search.toLowerCase()) ||
    t.subjects.some(s => s.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Teachers ({teachers.length})</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Teacher</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Add Teacher</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Full Name *</Label>
                <Input placeholder="Teacher's full name" value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" placeholder="teacher@email.com" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              </div>
              <div>
                <Label>Phone</Label>
                <Input placeholder="Phone number" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
              </div>

              <div>
                <Label className="mb-2 block">Subjects</Label>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                  {COMMON_SUBJECTS.map(subject => (
                    <Badge
                      key={subject}
                      variant={form.subjects.includes(subject) ? 'default' : 'outline'}
                      className="cursor-pointer text-xs"
                      onClick={() => toggleSubject(subject)}
                    >
                      {subject}
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <Input placeholder="Custom subject" value={customSubject} onChange={e => setCustomSubject(e.target.value)} className="flex-1" />
                  <Button variant="outline" size="sm" onClick={addCustomSubject}>Add</Button>
                </div>
              </div>

              <div>
                <Label className="mb-2 block">Assigned Classes</Label>
                {classes.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No classes yet. Add classes first.</p>
                ) : (
                  <div className="space-y-1.5">
                    {classes.map(cls => (
                      <div key={cls.id} className="flex items-center gap-2">
                        <Checkbox checked={form.class_ids.includes(cls.id)} onCheckedChange={() => toggleClass(cls.id)} />
                        <span className="text-sm">{cls.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Button onClick={addTeacher} className="w-full">Add Teacher</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search teachers..." className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Loading teachers...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <UserCog className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">
              {teachers.length === 0 ? 'No teachers registered yet.' : 'No teachers match your search.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(teacher => (
            <Card key={teacher.id}>
              <CardContent className="py-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{teacher.full_name}</span>
                      <Badge variant={teacher.status === 'active' ? 'default' : 'secondary'} className="text-[10px]">{teacher.status}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                      {teacher.email && <p>{teacher.email}</p>}
                      {teacher.phone && <p>{teacher.phone}</p>}
                      {teacher.subjects.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {teacher.subjects.map(s => (
                            <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                          ))}
                        </div>
                      )}
                      {teacher.class_names.length > 0 && (
                        <p className="mt-1">Classes: {teacher.class_names.join(', ')}</p>
                      )}
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive shrink-0" onClick={() => deleteTeacher(teacher.id)}>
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
