import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, UserPlus, Copy, RefreshCw, Eye, EyeOff, Pencil } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS } from '@/lib/constants';
import type { ClassLevel } from '@/lib/constants';
import { LearnerRequestsAndInvites } from '@/components/school-owner/LearnerRequestsAndInvites';


interface Learner {
  id: string;
  learner_uid: string;
  secret_code: string;
  full_name: string;
  class_id: string | null;
  class_name: string | null;
  gender: string | null;
  parent_contact: string | null;
  status: string;
  enrollment_type: string;
  created_at: string;
}

interface Props {
  schoolId: string;
  schoolCode: string;
  schoolCategory: string;
}

const getCategoryLevels = (category: string) => {
  const mapping: Record<string, string[]> = {
    nursery: ['early_years'],
    primary: ['primary'],
    secondary: ['secondary'],
    mixed: ['early_years', 'primary', 'secondary'],
  };
  return mapping[category] || ['early_years', 'primary', 'secondary'];
};

const getClassLevelsForCategory = (category: string) => {
  const levels = getCategoryLevels(category);
  const allClasses: { id: string; name: string }[] = [];
  levels.forEach(level => {
    const classes = CLASS_LEVELS_BY_EDUCATION[level as keyof typeof CLASS_LEVELS_BY_EDUCATION];
    if (classes) {
      classes.forEach(c => allClasses.push({ id: c.id, name: c.name }));
    }
  });
  return allClasses;
};

export const SchoolLearnersTab = ({ schoolId, schoolCode, schoolCategory }: Props) => {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [revealedCodes, setRevealedCodes] = useState<Set<string>>(new Set());
  const [form, setForm] = useState({
    full_name: '', class_id: '', gender: '', parent_contact: '',
  });

  // Edit state
  const [editingLearner, setEditingLearner] = useState<Learner | null>(null);
  const [editClassId, setEditClassId] = useState('');

  const availableClasses = getClassLevelsForCategory(schoolCategory);

  // Show subjects for the selected class (informational for learner context)
  const selectedClassName = availableClasses.find(c => c.id === form.class_id)?.name || null;
  const selectedClassSubjects = form.class_id && form.class_id in SUBJECTS_BY_CLASS
    ? [...SUBJECTS_BY_CLASS[form.class_id as ClassLevel]]
    : [];

  useEffect(() => { fetchData(); }, [schoolId]);

  const fetchData = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('school_learners')
      .select('*')
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });
    setLearners((data as Learner[]) || []);
    setLoading(false);
  };

  const addLearner = async () => {
    if (!form.full_name.trim()) { toast.error('Full name is required'); return; }
    if (!form.class_id) { toast.error('Please select a class'); return; }

    const { data: uidData } = await supabase.rpc('generate_learner_uid', { school_code_param: schoolCode });
    const { data: codeData } = await supabase.rpc('generate_secret_code');

    const selectedClass = availableClasses.find(c => c.id === form.class_id);
    const className = selectedClass?.name || null;

    const { error } = await supabase.from('school_learners').insert({
      school_id: schoolId,
      full_name: form.full_name.trim(),
      learner_uid: uidData,
      secret_code: codeData,
      class_id: null, // UUID column - constant IDs are strings, so we use class_name
      class_name: className,
      gender: form.gender || null,
      parent_contact: form.parent_contact.trim() || null,
      enrollment_type: 'internal',
    });

    if (error) { toast.error('Failed to add learner'); return; }

    const newLearner = await supabase.from('school_learners')
      .select('id').eq('learner_uid', uidData).single();
    if (newLearner.data) {
      await supabase.functions.invoke('learner-auth', {
        body: { action: 'register', learner_id: newLearner.data.id },
      });
    }

    toast.success('Learner registered successfully');
    setForm({ full_name: '', class_id: '', gender: '', parent_contact: '' });
    setShowAdd(false);
    fetchData();
  };

  const openEditDialog = (learner: Learner) => {
    setEditingLearner(learner);
    // Find matching class ID from constants by name
    const matchingClass = availableClasses.find(c => c.name === learner.class_name);
    setEditClassId(matchingClass?.id || '');
  };

  const saveEditLearner = async () => {
    if (!editingLearner) return;
    const selectedClass = availableClasses.find(c => c.id === editClassId);
    const { error } = await supabase
      .from('school_learners')
      .update({ class_name: selectedClass?.name || editingLearner.class_name } as any)
      .eq('id', editingLearner.id);
    if (error) { toast.error('Failed to update learner'); return; }
    toast.success('Learner updated');
    setEditingLearner(null);
    fetchData();
  };

  const resetCode = async (learnerId: string) => {
    const { data: codeData } = await supabase.rpc('generate_secret_code');
    const { error } = await supabase.from('school_learners').update({ secret_code: codeData }).eq('id', learnerId);
    if (error) { toast.error('Failed to reset code'); return; }
    await supabase.functions.invoke('learner-auth', {
      body: { action: 'reset_password', learner_id: learnerId, secret_code: codeData },
    });
    toast.success('Secret code reset');
    fetchData();
  };

  const toggleReveal = (id: string) => {
    setRevealedCodes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const copyCredentials = (learner: Learner) => {
    const text = `School Code: ${schoolCode}\nLearner ID: ${learner.learner_uid}\nSecret Code: ${learner.secret_code}`;
    navigator.clipboard.writeText(text);
    toast.success('Credentials copied to clipboard');
  };

  const filtered = learners.filter(l => {
    const matchSearch = l.full_name.toLowerCase().includes(search.toLowerCase()) || l.learner_uid.toLowerCase().includes(search.toLowerCase());
    const matchClass = filterClass === 'all' || l.class_name === availableClasses.find(c => c.id === filterClass)?.name;
    return matchSearch && matchClass;
  });

  const statusColor = (s: string) => s === 'active' ? 'default' : s === 'suspended' ? 'destructive' : 'secondary';

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <LearnerRequestsAndInvites schoolId={schoolId} onChanged={fetchData} />
      <div className="flex items-center justify-between flex-wrap gap-2">

        <h2 className="text-lg font-bold">Learners ({learners.length})</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><UserPlus className="h-4 w-4 mr-1" />Register Learner</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Register New Learner</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Full Name *</Label>
                <Input placeholder="Learner's full name" value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} />
              </div>
              <div>
                <Label>Class *</Label>
                <Select value={form.class_id} onValueChange={v => setForm(p => ({ ...p, class_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {availableClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {selectedClassSubjects.length > 0 && (
                <div>
                  <Label className="text-xs text-muted-foreground">Subjects for {selectedClassName}</Label>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {selectedClassSubjects.map(s => (
                      <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <Label>Gender</Label>
                <Select value={form.gender} onValueChange={v => setForm(p => ({ ...p, gender: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Parent Contact</Label>
                <Input placeholder="Phone number" value={form.parent_contact} onChange={e => setForm(p => ({ ...p, parent_contact: e.target.value }))} />
              </div>
              <Button onClick={addLearner} className="w-full">Register Learner</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Edit Learner Dialog */}
      <Dialog open={!!editingLearner} onOpenChange={(open) => { if (!open) setEditingLearner(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit {editingLearner?.full_name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Class</Label>
              <Select value={editClassId} onValueChange={setEditClassId}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {availableClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {editClassId && editClassId in SUBJECTS_BY_CLASS && (
              <div>
                <Label className="text-xs text-muted-foreground">Subjects for {availableClasses.find(c => c.id === editClassId)?.name}</Label>
                <div className="flex flex-wrap gap-1 mt-1">
                  {[...SUBJECTS_BY_CLASS[editClassId as ClassLevel]].map(s => (
                    <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                  ))}
                </div>
              </div>
            )}
            <Button onClick={saveEditLearner} className="w-full">Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name or ID..." className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {availableClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Loading learners...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <UserPlus className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">
              {learners.length === 0 ? 'No learners registered yet.' : 'No learners match your search.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(learner => (
            <Card key={learner.id}>
              <CardContent className="py-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{learner.full_name}</span>
                      <Badge variant={statusColor(learner.status)} className="text-[10px]">{learner.status}</Badge>
                      {learner.enrollment_type === 'application' && (
                        <Badge variant="outline" className="text-[10px]">App</Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                      <p>ID: <span className="font-mono font-medium text-foreground">{learner.learner_uid}</span></p>
                      <p className="flex items-center gap-1">
                        Code: 
                        <span className="font-mono font-medium text-foreground">
                          {revealedCodes.has(learner.id) ? learner.secret_code : '••••••••'}
                        </span>
                        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => toggleReveal(learner.id)}>
                          {revealedCodes.has(learner.id) ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </Button>
                      </p>
                      {learner.class_name && <p>Class: {learner.class_name}</p>}
                      {learner.gender && <p>Gender: {learner.gender}</p>}
                      {learner.parent_contact && <p>Parent: {learner.parent_contact}</p>}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditDialog(learner)} title="Edit class">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyCredentials(learner)} title="Copy credentials">
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => resetCode(learner.id)} title="Reset secret code">
                      <RefreshCw className="h-3.5 w-3.5" />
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
