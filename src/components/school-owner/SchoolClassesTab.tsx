import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, BookOpen, Pencil, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { getClassLevelsForCategory } from '@/lib/school-taxonomy';
import { CLASS_LEVELS_BY_EDUCATION } from '@/lib/constants';
import { SchoolSubjectsTab } from '@/components/school-owner/SchoolSubjectsTab';
import { classStreams, isClassTaken } from '@/lib/school-assignments';
import { sameClass } from '@/lib/class-labels';
import { fetchPublicProfiles } from "@/lib/public-profiles";

interface SchoolClass {
  id: string;
  school_id: string;
  name: string;
  level: string | null;
  class_level: string | null;
  stream: string | null;
  streams: string[] | null;
  subject_ids: string[] | null;
  class_teacher_id?: string | null;
  description: string | null;
  created_at: string;
}

interface SchoolSubject { id: string; name: string; source?: string | null; }

interface LibrarySubject { id: string; name: string; }

interface TeacherOption { user_id: string; name: string; }

const NO_TEACHER = '__none__';

interface Props {
  schoolId: string;
  schoolCategory?: string | null;
}

const CATEGORY_LEVEL_LABEL: Record<string, string> = {
  nursery: 'Nursery',
  primary: 'Primary',
  secondary: 'Secondary',
};

/** Human level label for a library class id (early_years / primary / secondary / ...) */
const levelLabelForClassId = (classId: string): string => {
  for (const [group, options] of Object.entries(CLASS_LEVELS_BY_EDUCATION)) {
    if ((options as readonly { id: string }[]).some((o) => o.id === classId)) {
      if (group === 'early_years') return 'Nursery';
      return group.charAt(0).toUpperCase() + group.slice(1);
    }
  }
  return '';
};

export const SchoolClassesTab = ({ schoolId, schoolCategory }: Props) => {
  const category = (schoolCategory || '').toLowerCase();
  const autoLevel = CATEGORY_LEVEL_LABEL[category] ?? '';

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [schoolSubjects, setSchoolSubjects] = useState<SchoolSubject[]>([]);
  const [librarySubjects, setLibrarySubjects] = useState<LibrarySubject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [streamInput, setStreamInput] = useState('');
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [form, setForm] = useState({ class_level: '', streams: [] as string[], subjects: [] as string[], class_teacher_id: '' });

  const libraryClasses = useMemo(() => getClassLevelsForCategory(category), [category]);
  const selectedClass = libraryClasses.find((c) => c.id === form.class_level) || null;
  const isEditing = !!editingId;

  const toggleSubject = (name: string) => setForm((p) => ({
    ...p,
    subjects: p.subjects.includes(name) ? p.subjects.filter((s) => s !== name) : [...p.subjects, name],
  }));

  /** Adds one stream at a time, ignoring blanks and duplicates in any letter case. */
  const addStream = () => {
    const name = streamInput.trim().replace(/\s+/g, ' ');
    if (!name) return;
    if (name.includes(',')) { toast.error('Add one stream at a time'); return; }
    if (form.streams.some((s) => s.toLowerCase() === name.toLowerCase())) { toast.error(`${name} is already a stream of this class`); return; }
    setForm((p) => ({ ...p, streams: [...p.streams, name] }));
    setStreamInput('');
  };
  const removeStream = (name: string) => setForm((p) => ({ ...p, streams: p.streams.filter((s) => s !== name) }));

  /** School subjects not yet chosen for this class, for the Add subject dropdown. */
  const addableSubjects = schoolSubjects.filter(
    (s) => !form.subjects.some((n) => n.toLowerCase() === s.name.toLowerCase()),
  );
  const addSchoolSubject = (id: string) => {
    const subject = schoolSubjects.find((s) => s.id === id);
    if (!subject) return;
    setForm((p) => ({ ...p, subjects: [...p.subjects, subject.name] }));
  };

  /** The class (other than the one being edited) that a teacher already leads, if any. */
  const classLedBy = (userId: string) =>
    classes.find((c) => c.id !== editingId && c.class_teacher_id === userId);

  useEffect(() => {
    fetchClasses();
    fetchSchoolSubjects();
    fetchTeachers();
  }, [schoolId]);

  // Load the Library/Admin curriculum subjects for the selected class
  useEffect(() => {
    if (!form.class_level) { setLibrarySubjects([]); return; }
    let cancelled = false;
    setLoadingSubjects(true);
    void (async () => {
      const { data } = await supabase
        .from('syllabus_subjects')
        .select('id, name')
        .eq('class_level', form.class_level)
        .order('display_order');
      if (cancelled) return;
      setLibrarySubjects(((data as LibrarySubject[] | null) ?? []));
      setLoadingSubjects(false);
    })();
    return () => { cancelled = true; };
  }, [form.class_level]);

  const fetchSchoolSubjects = async () => {
    const { data } = await supabase
      .from('school_subjects')
      .select('id, name, source')
      .eq('school_id', schoolId)
      .order('display_order')
      .order('name');
    setSchoolSubjects((data as SchoolSubject[]) || []);
  };

  /** Active teachers of this school, for the class teacher picker. */
  const fetchTeachers = async () => {
    const [{ data: emp }, { data: legacy }] = await Promise.all([
      supabase.from('school_teacher_employments').select('user_id').eq('school_id', schoolId).eq('status', 'active'),
      supabase.from('school_teachers').select('user_id, full_name').eq('school_id', schoolId).eq('status', 'active'),
    ]);
    const ids = Array.from(new Set([
      ...((emp as any[]) ?? []).map((e) => e.user_id),
      ...((legacy as any[]) ?? []).map((t) => t.user_id),
    ].filter(Boolean))) as string[];
    if (ids.length === 0) { setTeachers([]); return; }
    const { data: profiles } = await fetchPublicProfiles(ids);
    const byId = new Map(((profiles as any[]) ?? []).map((p) => [p.id, p]));
    const legacyName = new Map(((legacy as any[]) ?? []).filter((t) => t.user_id).map((t) => [t.user_id, t.full_name]));
    setTeachers(ids.map((id) => {
      const p = byId.get(id);
      const name = [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim() || legacyName.get(id) || p?.email || 'Teacher';
      return { user_id: id, name };
    }).sort((a, b) => a.name.localeCompare(b.name)));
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

  const resetForm = () => {
    setForm({ class_level: '', streams: [], subjects: [], class_teacher_id: '' });
    setStreamInput('');
    setEditingId(null);
  };

  const openAdd = () => { resetForm(); setShowForm(true); };

  const openEdit = (cls: SchoolClass) => {
    const names = schoolSubjects
      .filter((s) => (cls.subject_ids || []).includes(s.id))
      .map((s) => s.name);
    setEditingId(cls.id);
    setStreamInput('');
    setForm({
      // Older classes have no curriculum id; match them to the curriculum class by name.
      class_level: cls.class_level || libraryClasses.find((c) => sameClass(c.name, cls.name))?.id || '',
      streams: classStreams(cls),
      subjects: names,
      class_teacher_id: cls.class_teacher_id || '',
    });
    setShowForm(true);
  };

  /** Ensure the selected subject names exist as school subjects and return their ids. */
  const ensureSchoolSubjects = async (): Promise<string[]> => {
    const librarySet = new Set(librarySubjects.map((s) => s.name.toLowerCase()));
    const byName = new Map(schoolSubjects.map((s) => [s.name.toLowerCase(), s.id]));
    const ids: string[] = [];
    const toInsert = form.subjects.filter((n) => !byName.has(n.toLowerCase()));

    if (toInsert.length > 0) {
      const rows = toInsert.map((name, i) => ({
        school_id: schoolId,
        name,
        display_order: schoolSubjects.length + i,
        is_active: true,
        source: librarySet.has(name.toLowerCase()) ? 'library' : 'school',
        syllabus_subject_id: librarySubjects.find((s) => s.name.toLowerCase() === name.toLowerCase())?.id ?? null,
      }));
      const { data, error } = await (supabase.from('school_subjects') as any)
        .insert(rows)
        .select('id, name, source');
      if (error) throw error;
      ((data as SchoolSubject[]) || []).forEach((s) => byName.set(s.name.toLowerCase(), s.id));
    }

    form.subjects.forEach((n) => {
      const id = byName.get(n.toLowerCase());
      if (id) ids.push(id);
    });
    return ids;
  };

  const saveClass = async () => {
    if (!selectedClass) { toast.error('Select a class'); return; }
    if (isClassTaken(selectedClass, classes, editingId)) {
      toast.error(`${selectedClass.name} already exists in this school`);
      return;
    }
    const editingClass = editingId ? classes.find((c) => c.id === editingId) : null;
    setSaving(true);
    try {
      const subjectIds = await ensureSchoolSubjects();
      const streams = form.streams;
      const payload = {
        // Keep an existing class's name so learners' class labels stay the same.
        name: editingClass?.name || selectedClass.name,
        class_level: selectedClass.id,
        class_teacher_id: form.class_teacher_id || null,
        level: autoLevel || levelLabelForClassId(selectedClass.id) || null,
        stream: streams[0] || null,
        streams,
        subject_ids: subjectIds,
      };
      const { error } = editingId
        ? await (supabase.from('school_classes') as any).update(payload).eq('id', editingId)
        : await (supabase.from('school_classes') as any).insert({ school_id: schoolId, ...payload });
      if (error) throw error;
      toast.success(editingId ? 'Class updated' : 'Class added');
      resetForm();
      setShowForm(false);
      await Promise.all([fetchClasses(), fetchSchoolSubjects()]);
    } catch (e: any) {
      const msg = String(e?.message || '');
      if (/already the class teacher|uq_school_classes_class_teacher/.test(msg)) {
        toast.error(/already the class teacher/.test(msg) ? msg : 'This teacher is already class teacher of another class.');
        return;
      }
      toast.error(e?.code === '23505' || /already exists|uq_school_classes_school_class/.test(msg)
        ? `${selectedClass.name} already exists in this school`
        : msg || 'Failed to save class');
    } finally {
      setSaving(false);
    }
  };

  const deleteClass = async (id: string) => {
    const { error } = await supabase.from('school_classes').delete().eq('id', id);
    if (error) toast.error('Failed to delete class');
    else { toast.success('Class deleted'); fetchClasses(); }
  };

  // Curriculum subjects, plus any school subjects already chosen for this class.
  const allSubjectOptions = [
    ...librarySubjects.map((s) => ({ name: s.name, custom: false })),
    ...form.subjects
      .filter((n) => !librarySubjects.some((s) => s.name.toLowerCase() === n.toLowerCase()))
      .map((n) => ({ name: n, custom: true })),
  ];

  const remainingClasses = libraryClasses.filter((c) => !isClassTaken(c, classes)).length;
  const teacherName = (id?: string | null) => teachers.find((t) => t.user_id === id)?.name;

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <Tabs defaultValue="classes">
        <TabsList>
          <TabsTrigger value="classes">Classes</TabsTrigger>
          <TabsTrigger value="subjects">Subjects</TabsTrigger>
        </TabsList>

        <TabsContent value="classes" className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Classes ({classes.length})</h2>
            <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" />Add Class</Button>
          </div>

          <Dialog open={showForm} onOpenChange={(o) => { setShowForm(o); if (!o) resetForm(); }}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{isEditing ? 'Edit Class' : 'Add New Class'}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Class *</Label>
                  <Select
                    value={form.class_level}
                    onValueChange={(v) => setForm((p) => ({ ...p, class_level: v, subjects: [] }))}
                    disabled={isEditing}
                  >
                    <SelectTrigger><SelectValue placeholder="Select a class" /></SelectTrigger>
                    <SelectContent>
                      {libraryClasses.map((c) => {
                        const alreadyAdded = isClassTaken(c, classes, editingId);
                        return (
                          <SelectItem key={c.id} value={c.id} disabled={alreadyAdded}>
                            <span className="flex items-center gap-2">
                              {c.name}
                              {alreadyAdded && <span className="text-[11px] font-medium text-muted-foreground">Already exists</span>}
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">
                    Classes come from the SOMA KONNECT curriculum. {remainingClasses === 0 && !isEditing && 'All classes for your level have been added.'}
                  </p>
                </div>

                <div>
                  <Label>Level</Label>
                  <Input value={autoLevel || (selectedClass ? levelLabelForClassId(selectedClass.id) : '')} readOnly disabled />
                  <p className="text-xs text-muted-foreground mt-1">Set automatically from the selected class.</p>
                </div>

                <div>
                  <Label>Subjects offered in this class</Label>
                  {!form.class_level ? (
                    <p className="text-xs text-muted-foreground mt-1">Select a class first.</p>
                  ) : loadingSubjects ? (
                    <p className="text-xs text-muted-foreground mt-1">Loading curriculum subjects…</p>
                  ) : (
                    <>
                      {allSubjectOptions.length === 0 ? (
                        <p className="text-xs text-muted-foreground mt-1">No curriculum subjects for this class yet — add school subjects below.</p>
                      ) : (
                        <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-border p-2 grid grid-cols-2 gap-2">
                          {allSubjectOptions.map((s) => (
                            <label key={s.name} className="flex items-center gap-2 text-sm">
                              <Checkbox checked={form.subjects.includes(s.name)} onCheckedChange={() => toggleSubject(s.name)} />
                              <span className="truncate">{s.name}</span>
                              {s.custom && <Badge variant="secondary" className="text-[10px] px-1 py-0">School</Badge>}
                            </label>
                          ))}
                        </div>
                      )}
                      <div className="mt-2">
                        <Select value="" onValueChange={addSchoolSubject} disabled={addableSubjects.length === 0}>
                          <SelectTrigger>
                            <SelectValue placeholder={addableSubjects.length ? '+ Add subject' : 'All school subjects are already in this class'} />
                          </SelectTrigger>
                          <SelectContent>
                            {addableSubjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">Lists your school's subjects not yet in this class. Create new ones in the Subjects tab.</p>
                    </>
                  )}
                </div>

                <div>
                  <Label>Streams (optional)</Label>
                  {form.streams.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {form.streams.map((st) => (
                        <Badge key={st} variant="secondary" className="gap-1 text-xs">
                          {st}
                          <button type="button" className="rounded-sm hover:text-destructive" onClick={() => removeStream(st)} aria-label={`Remove stream ${st}`}>
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2 mt-2">
                    <Input
                      placeholder="Stream name, e.g. East"
                      value={streamInput}
                      onChange={(e) => setStreamInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addStream(); } }}
                    />
                    <Button type="button" variant="outline" onClick={addStream} disabled={!streamInput.trim()}>
                      <Plus className="h-4 w-4 mr-1" />Add
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Add one stream at a time. Streams are saved with the class.</p>
                </div>

                <div>
                  <Label>Class teacher (optional)</Label>
                  <Select
                    value={form.class_teacher_id || NO_TEACHER}
                    onValueChange={(v) => setForm((p) => ({ ...p, class_teacher_id: v === NO_TEACHER ? '' : v }))}
                  >
                    <SelectTrigger><SelectValue placeholder="No class teacher" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_TEACHER}>No class teacher</SelectItem>
                      {teachers.map((t) => {
                        const led = classLedBy(t.user_id);
                        return (
                          <SelectItem key={t.user_id} value={t.user_id} disabled={!!led}>
                            <span className="flex items-center gap-2">
                              {t.name}
                              {led && <span className="text-[11px] font-medium text-muted-foreground">Class teacher of {led.name}</span>}
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">The class teacher sees every learner in this class and is told when learners join or leave it.</p>
                  {teachers.some((t) => classLedBy(t.user_id)) && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Greyed-out teachers already lead another class. A teacher can be class teacher of one class only — remove them from that class first to move them here.
                    </p>
                  )}
                </div>

                <Button onClick={saveClass} disabled={saving || !form.class_level} className="w-full">
                  {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Add Class'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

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
              {classes.map((cls) => (
                <Card key={cls.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center justify-between gap-1">
                      <span className="truncate">{cls.name}</span>
                      <span className="flex items-center shrink-0">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(cls)} title="Edit class">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteClass(cls.id)} title="Delete class">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {cls.level && <p className="text-xs text-muted-foreground">Level: {cls.level}</p>}
                    {classStreams(cls).length > 0 && (
                      <p className="text-xs text-muted-foreground">Streams: {classStreams(cls).join(', ')}</p>
                    )}
                    {cls.class_teacher_id && (
                      <p className="text-xs text-muted-foreground">Class teacher: {teacherName(cls.class_teacher_id) || 'Teacher'}</p>
                    )}
                    {cls.subject_ids && cls.subject_ids.length > 0 && (
                      <p className="text-xs text-muted-foreground">Subjects: {schoolSubjects.filter((s) => cls.subject_ids!.includes(s.id)).map((s) => s.name).join(', ') || cls.subject_ids.length}</p>
                    )}
                    {cls.description && <p className="text-xs text-muted-foreground mt-1">{cls.description}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="subjects" className="pt-2">
          <SchoolSubjectsTab schoolId={schoolId} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
