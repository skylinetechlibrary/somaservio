import { useNavigationState } from '@/hooks/useNavigationState';
import { useEffect, useState, useRef } from 'react';
import { TeacherInvitations } from '@/components/school-owner/TeacherInvitations';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Plus, Trash2, UserCog, Search, Copy, RefreshCw, KeyRound, Pencil, Camera, UserMinus, Gavel, List, LayoutGrid, Activity } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2 } from '@/lib/r2';
import { toast } from 'sonner';
import {
  getClassLevelsForCategory,
  getClassNamesByIds,
  getSubjectsForClassIds,
  mapClassNamesToIds,
  type SchoolClassOption,
} from '@/lib/school-taxonomy';
import { useSchoolClassOptions } from '@/hooks/useSchoolClassOptions';
import { useOtherTeacherAssignments } from '@/hooks/useOtherTeacherAssignments';
import { TeacherClassAssignmentsEditor } from '@/components/school-owner/TeacherClassAssignmentsEditor';
import {
  assignmentLabel,
  assignmentsFromLegacy,
  parseAssignments,
  type TeacherClassAssignment,
} from '@/lib/teacher-class-assignments';
import { fetchPublicProfiles } from "@/lib/public-profiles";

interface Teacher {
  id: string;
  user_id?: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  subjects: string[];
  class_ids: string[];
  class_names: string[];
  status: string;
  teacher_uid: string | null;
  secret_code: string | null;
  photo_url: string | null;
  display_title: string | null;
  created_at: string;
  /** true when the row comes from school_teacher_employments (SOMA account teacher) */
  from_employment?: boolean;
  streams?: string[];
  /** Per-class streams and subjects; the flat lists above are derived from it. */
  class_assignments?: unknown;
}

interface Appeal {
  id: string;
  user_id: string;
  message: string;
  status: string;
  admin_response: string | null;
  created_at: string;
}

interface Props {
  schoolId: string;
  schoolCategory: string;
  onViewActivity?: (userId: string, name: string) => void;
}


const uniqueStrings = (values: Array<string | null | undefined>) => Array.from(
  new Set(
    values
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value)),
  ),
);

const normalizeTeacher = (teacher: Teacher, availableClasses: SchoolClassOption[]): Teacher => {
  const classIds = uniqueStrings([
    ...(teacher.class_ids || []),
    ...mapClassNamesToIds(teacher.class_names || [], availableClasses),
  ]);
  const classNames = uniqueStrings([
    ...getClassNamesByIds(classIds, availableClasses),
    ...(teacher.class_names || []),
  ]);
  const allowedSubjects = getSubjectsForClassIds(classIds);
  const selectedSubjects = uniqueStrings(teacher.subjects || []);

  return {
    ...teacher,
    class_ids: classIds,
    class_names: classNames,
    subjects: allowedSubjects.length > 0
      ? selectedSubjects.filter((subject) => allowedSubjects.includes(subject))
      : selectedSubjects,
  };
};

export const SchoolTeachersTab = ({ schoolId, schoolCategory, onViewActivity }: Props) => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [appealNames, setAppealNames] = useState<Record<string, string>>({});
  const [showAppeals, setShowAppeals] = useNavigationState("components/school-owner/SchoolTeachersTab.tsx.showAppeals", false);
  const [statusFilter, setStatusFilter] = useNavigationState<'all' | 'active' | 'suspended' | 'ended'>("components/school-owner/SchoolTeachersTab.tsx.statusFilter", 'all');
  const [view, setView] = useNavigationState<'grid' | 'list'>("components/school-owner/SchoolTeachersTab.tsx.view", 'list');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useNavigationState("components/school-owner/SchoolTeachersTab.tsx.search", '');
  const [showAdd, setShowAdd] = useState(false);
  const [schoolCode, setSchoolCode] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    display_title: '',
    subjects: [] as string[],
    class_ids: [] as string[],
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showCredentials, setShowCredentials] = useState<string | null>(null);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    display_title: '',
    status: 'active',
    streams: '',
    subjects: [] as string[],
    class_ids: [] as string[],
  });
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [editAssignments, setEditAssignments] = useState<TeacherClassAssignment[]>([]);
  // Classes as shown when the form opened; only re-saved when the owner changes them.
  const [editAssignmentsBaseline, setEditAssignmentsBaseline] = useState('[]');
  const { classes: schoolClasses, subjects: schoolSubjects } = useSchoolClassOptions(schoolId);
  const allOtherAssignments = useOtherTeacherAssignments(editingTeacher ? schoolId : null, editingTeacher?.id);
  const otherAssignments = allOtherAssignments.filter((o) => {
    if (!editingTeacher) return true;
    if (o.key === `${editingTeacher.from_employment ? 'emp' : 'st'}:${editingTeacher.id}`) return false;
    return !editingTeacher.user_id || o.user_id !== editingTeacher.user_id;
  });

  const availableClasses = getClassLevelsForCategory(schoolCategory);
  const availableSubjects = getSubjectsForClassIds(form.class_ids);

  useEffect(() => {
    void fetchData();
  }, [schoolId, schoolCategory]);

  const fetchData = async () => {
    setLoading(true);
    const [teachersRes, schoolRes, employmentRes] = await Promise.all([
      supabase
        .from('school_teachers')
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false }),
      supabase.from('schools').select('school_code').eq('id', schoolId).single(),
      supabase
        .from('school_teacher_employments')
        .select('id, user_id, status, role_title, subjects, class_names, streams, class_assignments, created_at')
        .eq('school_id', schoolId)
        .in('status', ['active', 'suspended', 'ended', 'left', 'retired'])
        .order('created_at', { ascending: false }),
    ]);

    const records = ((teachersRes.data as Teacher[]) || []).map((teacher) =>
      normalizeTeacher(teacher, availableClasses),
    );

    // Teachers who joined through an invitation live in school_teacher_employments.
    // Merge the active ones in so they always show under registered teachers.
    const employments = ((employmentRes.data as any[]) || []).filter((e) => e.user_id);
    const linkedUserIds = new Set(records.map((t) => t.user_id).filter(Boolean));
    const missing = employments.filter((e) => !linkedUserIds.has(e.user_id));

    let extra: Teacher[] = [];
    if (missing.length > 0) {
      const { data: profileRows } = await fetchPublicProfiles(missing.map((e) => e.user_id));
      const profileMap = new Map((profileRows as any[] | null)?.map((p) => [p.id, p]) ?? []);

      extra = missing.map((e) => {
        const p = profileMap.get(e.user_id);
        const name = [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim();
        return {
          id: e.id,
          user_id: e.user_id,
          full_name: name || p?.email || 'SOMA teacher',
          email: p?.email ?? null,
          phone: null,
          subjects: e.subjects || [],
          class_ids: [],
          class_names: e.class_names || [],
          streams: e.streams || [],
          class_assignments: e.class_assignments,
          status: e.status,
          teacher_uid: null,
          secret_code: null,
          photo_url: p?.avatar_url ?? null,
          display_title: e.role_title || 'Teacher',
          created_at: e.created_at,
          from_employment: true,
        } as Teacher;
      });
    }

    setTeachers([...extra, ...records]);
    setSchoolCode(schoolRes.data?.school_code || '');
    setLoading(false);
    void fetchAppeals();
  };

  const fetchAppeals = async () => {
    const { data } = await (supabase as any)
      .from('school_member_appeals')
      .select('id, user_id, message, status, admin_response, created_at')
      .eq('school_id', schoolId)
      .eq('member_type', 'teacher')
      .order('created_at', { ascending: false });

    const rows = ((data as Appeal[]) || []);
    setAppeals(rows);

    const ids = Array.from(new Set(rows.map((a) => a.user_id)));
    if (ids.length > 0) {
      const { data: profs } = await fetchPublicProfiles(ids);
      const map: Record<string, string> = {};
      (profs as any[] | null)?.forEach((p) => {
        map[p.id] = [p.first_name, p.last_name].filter(Boolean).join(' ').trim() || 'Teacher';
      });
      setAppealNames(map);
    }
  };

  const resolveAppeal = async (appealId: string, status: 'accepted' | 'rejected' | 'reviewed') => {
    const { error } = await (supabase as any)
      .from('school_member_appeals')
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq('id', appealId);
    if (error) { toast.error(error.message); return; }
    toast.success(`Appeal ${status}`);
    await fetchAppeals();
  };

  const changeTeacherStatus = async (teacher: Teacher, status: string) => {
    const { error } = teacher.from_employment
      ? await supabase.rpc('set_teacher_employment_status', { _employment_id: teacher.id, _status: status })
      : await supabase.rpc('set_school_teacher_status', { _teacher_id: teacher.id, _status: status });
    if (error) { toast.error(error.message); return; }
    toast.success('Status updated');
    await fetchData();
  };


  const validateAssignments = (classIds: string[], subjects: string[]) => {
    if (classIds.length === 0) {
      toast.error('Please assign at least one class');
      return false;
    }

    const allowedSubjects = getSubjectsForClassIds(classIds);
    if (allowedSubjects.length > 0 && subjects.length === 0) {
      toast.error('Please assign at least one subject');
      return false;
    }

    return true;
  };

  const updateClassSelection = (nextClassIds: string[], isEdit = false) => {
    const allowedSubjects = getSubjectsForClassIds(nextClassIds);

    if (isEdit) {
      setEditForm((previous) => ({
        ...previous,
        class_ids: nextClassIds,
        subjects: previous.subjects.filter((subject) => allowedSubjects.includes(subject)),
      }));
      return;
    }

    setForm((previous) => ({
      ...previous,
      class_ids: nextClassIds,
      subjects: previous.subjects.filter((subject) => allowedSubjects.includes(subject)),
    }));
  };

  const toggleSubject = (subject: string, isEdit = false) => {
    if (isEdit) {
      setEditForm((previous) => ({
        ...previous,
        subjects: previous.subjects.includes(subject)
          ? previous.subjects.filter((value) => value !== subject)
          : [...previous.subjects, subject],
      }));
      return;
    }

    setForm((previous) => ({
      ...previous,
      subjects: previous.subjects.includes(subject)
        ? previous.subjects.filter((value) => value !== subject)
        : [...previous.subjects, subject],
    }));
  };

  const toggleClass = (classId: string, isEdit = false) => {
    const selectedClassIds = isEdit ? editForm.class_ids : form.class_ids;
    const nextClassIds = selectedClassIds.includes(classId)
      ? selectedClassIds.filter((value) => value !== classId)
      : [...selectedClassIds, classId];

    updateClassSelection(nextClassIds, isEdit);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Photo must be under 2MB');
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const uploadPhoto = async (teacherId: string): Promise<string | null> => {
    if (!photoFile) return null;
    try {
      const ext = photoFile.name.split('.').pop();
      const path = `${schoolId}/${teacherId}-${Date.now()}.${ext}`;
      const up = await uploadToR2('school-admin-photos', path, photoFile, photoFile.type);
      return up.publicUrl;
    } catch (err) {
      console.error('Photo upload error:', err);
      return null;
    }
  };


  const addTeacher = async () => {
    if (!form.full_name.trim()) {
      toast.error('Full name is required');
      return;
    }

    if (!validateAssignments(form.class_ids, form.subjects)) {
      return;
    }

    setUploading(true);
    const selectedClassNames = getClassNamesByIds(form.class_ids, availableClasses);

    const [uidRes, codeRes] = await Promise.all([
      supabase.rpc('generate_teacher_uid', { school_code_param: schoolCode }),
      supabase.rpc('generate_secret_code'),
    ]);

    if (uidRes.error || codeRes.error) {
      toast.error('Failed to generate credentials');
      setUploading(false);
      return;
    }

    const teacherUid = uidRes.data as string;
    const secretCode = codeRes.data as string;
    const cleanCode = schoolCode.toLowerCase().replace(/[^a-z0-9]/g, '');
    const autoEmail = `${teacherUid.toLowerCase().replace(/[^a-z0-9]/g, '')}@${cleanCode}.soma.education`;
    const tempId = crypto.randomUUID();

    let photoUrl: string | null = null;
    if (photoFile) {
      photoUrl = await uploadPhoto(tempId);
    }

    const { error } = await supabase.from('school_teachers').insert({
      school_id: schoolId,
      full_name: form.full_name.trim(),
      email: autoEmail,
      phone: form.phone.trim() || null,
      subjects: form.subjects,
      class_ids: form.class_ids,
      class_names: selectedClassNames,
      teacher_uid: teacherUid,
      secret_code: secretCode,
      photo_url: photoUrl,
      display_title: form.display_title.trim() || null,
    } as never);

    if (error) {
      toast.error(`Failed to add teacher: ${error.message}`);
      setUploading(false);
      return;
    }

    toast.success('Teacher added successfully');
    setForm({ full_name: '', phone: '', display_title: '', subjects: [], class_ids: [] });
    setPhotoFile(null);
    setPhotoPreview(null);
    setShowAdd(false);
    setUploading(false);
    await fetchData();
  };

  const openEditDialog = (teacher: Teacher) => {
    const normalizedTeacher = normalizeTeacher(teacher, availableClasses);
    setEditingTeacher(normalizedTeacher);
    setEditPhotoFile(null);
    setEditPhotoPreview(null);
    setEditForm({
      full_name: normalizedTeacher.full_name || '',
      phone: normalizedTeacher.phone || '',
      email: normalizedTeacher.email || '',
      display_title: normalizedTeacher.display_title || '',
      status: normalizedTeacher.status || 'active',
      streams: (normalizedTeacher.streams || []).join(', '),
      subjects: [...normalizedTeacher.subjects],
      class_ids: [...normalizedTeacher.class_ids],
    });
    const stored = parseAssignments(teacher.class_assignments);
    // Older teachers only have flat lists; turn them into per-class entries the owner can adjust.
    const initial = stored.length > 0 ? stored : assignmentsFromLegacy(
      uniqueStrings([...(teacher.class_names || []), ...getClassNamesByIds(teacher.class_ids || [], availableClasses)]),
      teacher.streams || [],
      teacher.subjects || [],
      schoolClasses,
      schoolSubjects,
    );
    setEditAssignments(initial);
    setEditAssignmentsBaseline(JSON.stringify(toAssignmentPayload(initial)));
  };

  const toAssignmentPayload = (list: TeacherClassAssignment[]) =>
    list.map(({ class_id, streams, subject_ids }) => ({ class_id, streams, subject_ids }));
  const assignmentPayload = () => toAssignmentPayload(editAssignments);
  /** Untouched classes are left as stored, so fixing a name or phone never re-checks converted classes. */
  const assignmentsChanged = () => JSON.stringify(assignmentPayload()) !== editAssignmentsBaseline;

  const handleEditPhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Photo must be under 2MB');
      return;
    }
    setEditPhotoFile(file);
    setEditPhotoPreview(URL.createObjectURL(file));
  };

  const saveTeacherEdit = async () => {
    if (!editingTeacher) {
      return;
    }

    setSavingEdit(true);

    if (editingTeacher.from_employment) {
      if (!assignmentsChanged()) {
        setSavingEdit(false);
        toast.success('Teacher updated');
        setEditingTeacher(null);
        return;
      }
      // Class names, streams and subjects are filled in from these per-class entries.
      const { error } = await supabase
        .from('school_teacher_employments')
        .update({ class_assignments: assignmentPayload() } as never)
        .eq('id', editingTeacher.id);

      setSavingEdit(false);
      if (error) {
        toast.error(error.message || 'Failed to update teacher');
        return;
      }
      toast.success('Teacher updated');
      setEditingTeacher(null);
      await fetchData();
      return;
    }

    if (!editForm.full_name.trim()) {
      setSavingEdit(false);
      toast.error('Full name is required');
      return;
    }

    let photoUrl = editingTeacher.photo_url;
    if (editPhotoFile) {
      try {
        const ext = editPhotoFile.name.split('.').pop();
        const path = `${schoolId}/${editingTeacher.id}-${Date.now()}.${ext}`;
        const up = await uploadToR2('school-admin-photos', path, editPhotoFile, editPhotoFile.type);
        photoUrl = up.publicUrl;
      } catch (err) {
        console.error('Photo upload error:', err);
        toast.error('Photo upload failed — other changes will still be saved');
      }
    }

    const { error } = await supabase
      .from('school_teachers')
      .update({
        full_name: editForm.full_name.trim(),
        phone: editForm.phone.trim() || null,
        ...(assignmentsChanged() ? { class_assignments: assignmentPayload() } : {}),
        photo_url: photoUrl,
      } as never)
      .eq('id', editingTeacher.id);

    setSavingEdit(false);

    if (error) {
      toast.error(error.message || 'Failed to update teacher');
      return;
    }

    toast.success('Teacher updated');
    setEditingTeacher(null);
    await fetchData();
  };

  /** Ends the school relationship only — the SOMA account and personal content stay intact. */
  const endEmployment = async (teacher: Teacher) => {
    const confirmed = window.confirm(
      `End ${teacher.full_name}'s employment at this school? Their SOMA account, profile and personal content are not affected.`,
    );
    if (!confirmed) return;

    const { error } = teacher.from_employment
      ? await supabase.rpc('set_teacher_employment_status', { _employment_id: teacher.id, _status: 'ended' })
      : await supabase.rpc('set_school_teacher_status', { _teacher_id: teacher.id, _status: 'ended' });

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Employment ended');
    await fetchData();
  };


  const resetSecretCode = async (teacherId: string) => {
    const { data: newCode, error: codeError } = await supabase.rpc('generate_secret_code');
    if (codeError) {
      toast.error('Failed to generate new code');
      return;
    }

    const { error } = await supabase
      .from('school_teachers')
      .update({ secret_code: newCode } as never)
      .eq('id', teacherId);

    if (error) {
      toast.error('Failed to reset code');
      return;
    }

    toast.success('Secret code reset');
    await fetchData();
  };

  const copyToClipboard = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  const ENDED_STATUSES = ['ended', 'left', 'retired'];

  /** Removes the person from THIS school only. Their SOMA account is never deleted. */
  const deleteTeacher = async (teacher: Teacher) => {
    if (!ENDED_STATUSES.includes(teacher.status)) {
      toast.error('End this teacher\'s employment before removing them from the school');
      return;
    }

    const confirmed = window.confirm(
      `Remove ${teacher.full_name} from this school? This only deletes the school relationship — their SOMA account, profile, content and other schools stay untouched.`,
    );
    if (!confirmed) return;

    const { error } = await supabase.rpc('remove_teacher_from_school', {
      _teacher_id: teacher.id,
      _from_employment: !!teacher.from_employment,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success('Teacher removed from this school');
    await fetchData();
  };

  const matchesStatus = (status: string) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'ended') return ['ended', 'left', 'retired'].includes(status);
    return status === statusFilter;
  };

  const filteredTeachers = teachers.filter((teacher) => matchesStatus(teacher.status) && (
    teacher.full_name.toLowerCase().includes(search.toLowerCase())
      || teacher.subjects?.some((subject) => subject.toLowerCase().includes(search.toLowerCase()))
      || teacher.class_names?.some((className) => className.toLowerCase().includes(search.toLowerCase()))
  ));

  const activeCount = teachers.filter((t) => t.status === 'active').length;
  const pendingAppeals = appeals.filter((a) => a.status === 'pending').length;


  const renderAssignmentPicker = (
    subjects: string[],
    availableSubjectOptions: string[],
    classIds: string[],
    onToggleSubject: (subject: string) => void,
    onToggleClass: (classId: string) => void,
  ) => (
    <>
      <div>
        <Label className="mb-2 block">Assigned Classes *</Label>
        {availableClasses.length === 0 ? (
          <p className="text-xs text-muted-foreground">No classes are available for this school category yet.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {availableClasses.map((classOption) => (
              <label key={classOption.id} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
                <Checkbox
                  checked={classIds.includes(classOption.id)}
                  onCheckedChange={() => onToggleClass(classOption.id)}
                />
                <span>{classOption.name}</span>
              </label>
            ))}
          </div>
        )}

        {classIds.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {getClassNamesByIds(classIds, availableClasses).map((className) => (
              <Badge key={className} variant="secondary" className="text-[10px]">{className}</Badge>
            ))}
          </div>
        )}
      </div>

      <div>
        <Label className="mb-2 block">Assigned Subjects *</Label>
        {classIds.length === 0 ? (
          <p className="text-xs text-muted-foreground">Choose at least one class to load the correct subjects.</p>
        ) : availableSubjectOptions.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {availableSubjectOptions.map((subject) => (
              <Badge
                key={subject}
                variant={subjects.includes(subject) ? 'default' : 'outline'}
                className="cursor-pointer text-xs"
                onClick={() => onToggleSubject(subject)}
              >
                {subject}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No subjects are available for the selected classes.</p>
        )}

        {subjects.length > 0 && (
          <div className="mt-2">
            <p className="mb-1 text-xs text-muted-foreground">Selected subjects ({subjects.length})</p>
            <div className="flex flex-wrap gap-1">
              {subjects.map((subject) => (
                <Badge
                  key={subject}
                  variant="default"
                  className="cursor-pointer text-[10px]"
                  onClick={() => onToggleSubject(subject)}
                >
                  {subject} ×
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="container mx-auto space-y-4 px-4 py-6">
      <TeacherInvitations schoolId={schoolId} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          Teachers ({teachers.length}) <span className="text-xs font-normal text-muted-foreground">• {activeCount} active</span>
        </h2>
        <Button variant="outline" size="sm" onClick={() => setShowAppeals(true)}>
          <Gavel className="mr-1.5 h-4 w-4" /> Appeals
          {pendingAppeals > 0 && <Badge className="ml-1.5 h-4 px-1.5 text-[10px]">{pendingAppeals}</Badge>}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search teachers..."
            className="pl-8"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="ended">Ended</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex rounded-md border">
          <Button variant={view === 'list' ? 'secondary' : 'ghost'} size="icon" className="h-9 w-9 rounded-r-none" onClick={() => setView('list')} title="List view">
            <List className="h-4 w-4" />
          </Button>
          <Button variant={view === 'grid' ? 'secondary' : 'ghost'} size="icon" className="h-9 w-9 rounded-l-none" onClick={() => setView('grid')} title="Grid view">
            <LayoutGrid className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Dialog open={showAppeals} onOpenChange={setShowAppeals}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Teacher Appeals</DialogTitle></DialogHeader>
          {appeals.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No appeals submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {appeals.map((a) => (
                <div key={a.id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{appealNames[a.user_id] || 'Teacher'}</span>
                    <Badge variant={a.status === 'pending' ? 'default' : 'secondary'} className="text-[10px]">{a.status}</Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(a.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{a.message}</p>
                  {a.status === 'pending' && (
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => void resolveAppeal(a.id, 'accepted')}>Accept</Button>
                      <Button size="sm" variant="outline" onClick={() => void resolveAppeal(a.id, 'rejected')}>Reject</Button>
                      <Button size="sm" variant="ghost" onClick={() => void resolveAppeal(a.id, 'reviewed')}>Mark reviewed</Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>


      <Dialog open={!!editingTeacher} onOpenChange={(open) => { if (!open) setEditingTeacher(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit {editingTeacher?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editingTeacher?.from_employment && (
              <div className="flex items-center gap-3">
                <Avatar className="h-14 w-14">
                  {(editPhotoPreview || editingTeacher?.photo_url) ? (
                    <AvatarImage src={editPhotoPreview || editingTeacher?.photo_url || ''} alt="Teacher photo" />
                  ) : null}
                  <AvatarFallback className="bg-muted text-xs">
                    {(editForm.full_name || '?').split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleEditPhotoSelect}
                  />
                  <Button variant="outline" size="sm" onClick={() => editFileInputRef.current?.click()}>
                    <Camera className="mr-2 h-3.5 w-3.5" /> Change photo
                  </Button>
                  <p className="mt-1 text-[11px] text-muted-foreground">JPG or PNG, max 2MB</p>
                </div>
              </div>
            )}

            {editingTeacher?.from_employment ? (
              <div className="rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground">
                SOMA account teacher — name, photo and email are managed on their personal profile.
                {editingTeacher?.email ? ` (${editingTeacher.email})` : ''}
              </div>
            ) : (
              <>
                <div>
                  <Label>Full Name *</Label>
                  <Input
                    value={editForm.full_name}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, full_name: e.target.value }))}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>Phone</Label>
                    <Input
                      value={editForm.phone}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
                      placeholder="Optional"
                    />
                  </div>
                  <div>
                    <Label>Login Email</Label>
                    <Input value={editForm.email} disabled />
                  </div>
                </div>
                {editingTeacher?.teacher_uid && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>Teacher ID</Label>
                      <Input value={editingTeacher.teacher_uid} disabled />
                    </div>
                    <div>
                      <Label>Secret Code</Label>
                      <Input value={editingTeacher.secret_code || ''} disabled />
                    </div>
                  </div>
                )}
              </>
            )}

            <TeacherClassAssignmentsEditor
              classes={schoolClasses}
              subjects={schoolSubjects}
              others={otherAssignments}
              value={editAssignments}
              onChange={setEditAssignments}
            />

            <div>
              <Label>Employment Status</Label>
              <Select
                value={editForm.status}
                onValueChange={async (value) => {
                  if (!editingTeacher) return;
                  setEditForm((prev) => ({ ...prev, status: value }));
                  const { error } = editingTeacher.from_employment
                    ? await supabase.rpc('set_teacher_employment_status', { _employment_id: editingTeacher.id, _status: value })
                    : await supabase.rpc('set_school_teacher_status', { _teacher_id: editingTeacher.id, _status: value });
                  if (error) { toast.error(error.message); return; }
                  toast.success('Status updated');
                  setEditingTeacher((prev) => (prev ? { ...prev, status: value } : prev));
                  await fetchData();
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="ended">Employment Ended</SelectItem>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="retired">Retired</SelectItem>
                </SelectContent>
              </Select>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Ending employment only closes the relationship with this school. The teacher keeps their SOMA account, profile and personal content.
              </p>
            </div>

            <Button onClick={saveTeacherEdit} disabled={savingEdit} className="w-full">
              {savingEdit ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {loading ? (
        <div className="py-8 text-center text-muted-foreground">Loading teachers...</div>
      ) : filteredTeachers.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <UserCog className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">
              {teachers.length === 0 ? 'No teachers registered yet.' : 'No teachers match your search.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className={view === 'grid' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3' : 'grid gap-2 lg:grid-cols-2'}>
          {filteredTeachers.map((teacher) => {
            const teacherClassNames = teacher.class_names?.length > 0
              ? teacher.class_names
              : getClassNamesByIds(teacher.class_ids, availableClasses);
            const perClass = parseAssignments(teacher.class_assignments);

            const actions = (
              <div className={view === 'grid' ? 'flex flex-wrap items-center gap-1' : 'flex shrink-0 flex-col gap-1'}>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => openEditDialog(teacher)}
                  title="Edit teacher"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {teacher.user_id && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => onViewActivity?.(teacher.user_id!, teacher.full_name)}
                    disabled={!onViewActivity}
                    title="View teacher activity"
                  >
                    <Activity className="h-4 w-4" />
                  </Button>
                )}
                {!ENDED_STATUSES.includes(teacher.status) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => void endEmployment(teacher)}
                    title="End employment at this school"
                  >
                    <UserMinus className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive disabled:opacity-40"
                  disabled={!ENDED_STATUSES.includes(teacher.status)}
                  onClick={() => void deleteTeacher(teacher)}
                  title={ENDED_STATUSES.includes(teacher.status)
                    ? 'Remove from this school'
                    : 'End employment first'}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            );

            const statusPicker = (
              <Select value={teacher.status} onValueChange={(value) => void changeTeacherStatus(teacher, value)}>
                <SelectTrigger className="h-7 w-[140px] text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="ended">Employment Ended</SelectItem>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="retired">Retired</SelectItem>
                </SelectContent>
              </Select>
            );

            const meta = (
              <div className="mt-1 space-y-1 text-xs text-muted-foreground">
                {teacher.phone && <p>{teacher.phone}</p>}
                {teacher.from_employment && <p>SOMA account teacher{teacher.email ? ` • ${teacher.email}` : ''}</p>}
                {perClass.length > 0 ? (
                  perClass.map((a) => (
                    <p key={a.class_id}>
                      {assignmentLabel(a, schoolClasses.find((c) => c.id === a.class_id)?.name)}: {(a.subjects ?? []).join(', ') || 'No subjects'}
                    </p>
                  ))
                ) : (
                  <>
                    {teacherClassNames.length > 0 && <p>Classes: {teacherClassNames.join(', ')}</p>}
                    {(teacher.streams?.length ?? 0) > 0 && <p>Streams: {teacher.streams!.join(', ')}</p>}
                  </>
                )}
                <p>Joined {new Date(teacher.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                {perClass.length === 0 && teacher.subjects?.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {teacher.subjects.map((subject) => (
                      <Badge key={subject} variant="outline" className="text-[10px]">{subject}</Badge>
                    ))}
                  </div>
                )}
              </div>
            );

            if (view === 'grid') {
              return (
                <Card key={teacher.id}>
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-12 w-12 shrink-0">
                        {teacher.photo_url ? <AvatarImage src={teacher.photo_url} alt={teacher.full_name} /> : null}
                        <AvatarFallback className="bg-muted text-xs">
                          {teacher.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{teacher.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">{teacher.display_title || 'Teacher'}</p>
                        <Badge variant={teacher.status === 'active' ? 'default' : 'secondary'} className="mt-1 text-[10px]">
                          {teacher.status}
                        </Badge>
                      </div>
                    </div>
                    {meta}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {statusPicker}
                      {actions}
                    </div>
                  </CardContent>
                </Card>
              );
            }

            return (
              <Card key={teacher.id}>
                <CardContent className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <Avatar className="h-10 w-10 shrink-0">
                        {teacher.photo_url ? (
                          <AvatarImage src={teacher.photo_url} alt={teacher.full_name} />
                        ) : null}
                        <AvatarFallback className="text-xs bg-muted">
                          {teacher.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{teacher.full_name}</span>
                          {teacher.display_title && (
                            <span className="text-xs text-muted-foreground">• {teacher.display_title}</span>
                          )}
                          <Badge variant={teacher.status === 'active' ? 'default' : 'secondary'} className="text-[10px]">
                            {teacher.status}
                          </Badge>
                          {statusPicker}
                        </div>

                      {teacher.teacher_uid && (
                        <div className="mt-2 space-y-1 rounded-lg bg-muted/50 p-2">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-muted-foreground">Teacher ID:</span>
                            <code className="font-mono font-medium text-foreground">{teacher.teacher_uid}</code>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5"
                              onClick={() => void copyToClipboard(teacher.teacher_uid!, 'Teacher ID')}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-muted-foreground">Secret Code:</span>
                            {showCredentials === teacher.id ? (
                              <>
                                <code className="font-mono font-medium text-foreground">{teacher.secret_code}</code>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5"
                                  onClick={() => void copyToClipboard(teacher.secret_code!, 'Secret Code')}
                                >
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-5 px-2 text-xs"
                                onClick={() => setShowCredentials(teacher.id)}
                              >
                                Show
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5 text-muted-foreground"
                              onClick={() => void resetSecretCode(teacher.id)}
                              title="Reset code"
                            >
                              <RefreshCw className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      )}

                      {meta}
                      </div>
                    </div>

                    {actions}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

    </div>
  );
};
