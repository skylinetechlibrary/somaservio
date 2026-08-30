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
import { Plus, Search, FileText, Trash2, Upload, Download, Eye, BarChart3, List, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2, deleteFromR2, getR2OrSignedUrl } from '@/lib/r2';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { getClassLevelsForCategory, getSubjectsForClassIds, matchClassLevelId } from '@/lib/school-taxonomy';
import { TERMS } from '@/lib/constants';
import ResourceSourcePicker, { type ResourceSource } from '@/components/library/ResourceSourcePicker';
import SchoolResourceCard from '@/components/schools/SchoolResourceCard';
import ResourcePreview from '@/components/library/ResourcePreview';
import ResourceAttachmentsEditor, { persistAttachments, type PendingAttachment } from '@/components/library/ResourceAttachmentsEditor';
import RelatedResourcesPicker, { persistRelations, type RelatedRef } from '@/components/library/RelatedResourcesPicker';

interface SchoolClass { id: string; name: string; streams?: string[] | null; subject_ids?: string[] | null; }
interface SchoolSubject { id: string; name: string; }
interface ResourceTypeOption { id: string; name: string; }

interface Resource {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_id: string | null;
  class_name: string | null;
  stream: string | null;
  resource_type: string;
  file_path: string | null;
  is_free: boolean;
  is_public: boolean;
  price: number;
  download_count: number;
  file_type?: string | null;
  file_size?: number | null;
  thumbnail_path?: string | null;
  preview_count?: number | null;
  share_count?: number | null;
  created_at: string;
  uploader_id?: string | null;
  origin?: 'school' | 'library';
}

interface Props { schoolId: string; autoOpenAdd?: boolean; }

const FALLBACK_RESOURCE_TYPES: ResourceTypeOption[] = [
  { id: 'lesson_notes', name: 'Lesson Notes' },
  { id: 'schemes_of_work', name: 'Schemes of Work' },
  { id: 'past_papers', name: 'Past Papers' },
  { id: 'work_books', name: 'Work Books' },
  { id: 'curriculum', name: 'Curriculum' },
];

export const SchoolResourcesTab = ({ schoolId, autoOpenAdd = false }: Props) => {
  const navigate = useNavigate();
  const [view, setView] = useState<'grid' | 'list'>('list');
  const [resources, setResources] = useState<Resource[]>([]);
  const [uploaderNames, setUploaderNames] = useState<Record<string, string>>({});
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SchoolSubject[]>([]);
  const [resourceTypes, setResourceTypes] = useState<ResourceTypeOption[]>(FALLBACK_RESOURCE_TYPES);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [showAdd, setShowAdd] = useState(autoOpenAdd);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', subject: '', class_id: '', stream: 'All',
    resource_type: '', is_free: true, is_public: false, price: 0, term: 'all',
  });
  const [publishTo, setPublishTo] = useState<'school' | 'library' | 'all'>('school');
  const [step, setStep] = useState<1 | 2>(1);
  const [source, setSource] = useState<ResourceSource>({ source_type: null, source_name: null, source_ref_id: null });
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [related, setRelated] = useState<RelatedRef[]>([]);
  const [schoolCategory, setSchoolCategory] = useState<string>('');
  const [schoolLevel, setSchoolLevel] = useState<string>('');
  const [libClasses, setLibClasses] = useState<string[]>([]);
  const [libSubjects, setLibSubjects] = useState<string[]>([]);
  const [adminIds, setAdminIds] = useState<string[]>([]);
  const [uploaderFilter, setUploaderFilter] = useState<'all' | 'admin' | 'teacher'>('all');
  // System-admin managed syllabus subjects, keyed by library class_level id.
  const [syllabusSubjects, setSyllabusSubjects] = useState<Record<string, string[]>>({});
  const [previewResource, setPreviewResource] = useState<Resource | null>(null);

  useEffect(() => { fetchData(); }, [schoolId]);

  const fetchData = async () => {
    setLoading(true);
    const [resRes, libRes, classesRes, subjectsRes, typesRes, schoolRes] = await Promise.all([
      supabase.from('school_resources').select('*').eq('school_id', schoolId).order('created_at', { ascending: false }),
      // School-owned resources published through the Library/Studio flow
      // (admins AND teachers) so the dashboard shows the school's full collection.
      (supabase as any).from('resources').select('*').eq('published_school_id', schoolId).order('created_at', { ascending: false }),
      supabase.from('school_classes').select('id, name, streams, subject_ids').eq('school_id', schoolId).order('name'),
      supabase.from('school_subjects').select('id, name').eq('school_id', schoolId).eq('is_active', true).order('display_order').order('name'),
      (supabase as any).from('resource_types').select('id, name, active, display_order').eq('active', true).order('display_order'),
      supabase.from('schools').select('category, education_level').eq('id', schoolId).maybeSingle(),
    ]);
    const own = ((resRes.data as unknown as Resource[]) || []).map(r => ({ ...r, origin: 'school' as const }));
    const lib = (((libRes as any)?.data as any[]) || []).map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description ?? null,
      subject: r.subject ?? null,
      class_id: null,
      class_name: (r.class_levels || [])[0] ?? r.class_level ?? null,
      stream: (r.streams || [])[0] ?? null,
      resource_type: r.resource_type,
      file_path: r.file_path ?? null,
      is_free: r.is_free ?? true,
      is_public: r.is_public ?? true,
      price: r.price ?? 0,
      download_count: r.download_count ?? 0,
      file_type: r.file_type ?? null,
      file_size: r.file_size ?? null,
      thumbnail_path: r.thumbnail_path ?? null,
      preview_count: r.preview_count ?? 0,
      share_count: r.share_count ?? 0,
      created_at: r.created_at,
      uploader_id: r.uploader_id ?? r.owner_user_id ?? null,
      origin: 'library' as const,
    })) as Resource[];
    const merged = [...own, ...lib].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    setResources(merged);

    // Uploader attribution ("By: Name") from the real uploader profile.
    const ids = Array.from(new Set(merged.map(r => r.uploader_id).filter(Boolean))) as string[];
    if (ids.length) {
      const { data: profs } = await supabase
        .from('profiles').select('id, first_name, last_name, title_at_workplace').in('id', ids);
      const map: Record<string, string> = {};
      (profs || []).forEach((p: any) => {
        const name = `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim();
        map[p.id] = p.title_at_workplace ? `${p.title_at_workplace} ${name}`.trim() : name;
      });
      setUploaderNames(map);
    } else setUploaderNames({});

    setClasses((classesRes.data as unknown as SchoolClass[]) || []);
    setSubjects((subjectsRes.data as SchoolSubject[]) || []);
    setSchoolCategory(((schoolRes.data as any)?.category as string) || '');
    setSchoolLevel(((schoolRes.data as any)?.education_level as string) || '');
    const types = (typesRes as any)?.data as ResourceTypeOption[] | null;
    const typeOptions = types && types.length > 0
      ? types.map((t: any) => ({ id: t.id, name: t.name }))
      : FALLBACK_RESOURCE_TYPES;
    setResourceTypes(typeOptions);
    setForm(p => ({ ...p, resource_type: p.resource_type || typeOptions[0]?.id || '' }));

    // Backend-authoritative admin list (owner + appointed administrators).
    const { data: adminRows } = await (supabase as any).rpc('school_admin_user_ids', { _school_id: schoolId });
    setAdminIds(((adminRows as any[]) || []).map((r: any) => (typeof r === 'string' ? r : r.user_id)).filter(Boolean));

    // Syllabus subjects are curated by the system admin (Admin → Syllabus),
    // keyed by the canonical library class_level.
    const { data: sylRows } = await (supabase as any)
      .from('syllabus_subjects').select('class_level, name, display_order').order('display_order');
    const sylMap: Record<string, string[]> = {};
    ((sylRows as any[]) || []).forEach((r: any) => {
      if (!r?.class_level || !r?.name) return;
      (sylMap[r.class_level] ||= []).push(r.name);
    });
    setSyllabusSubjects(sylMap);
    setLoading(false);
  };

  const subjectsForLevels = (levelIds: Array<string | null | undefined>) => {
    const fromSyllabus = levelIds
      .filter(Boolean)
      .flatMap(id => syllabusSubjects[id as string] || []);
    // Fall back to the built-in library taxonomy when the syllabus has no entry yet.
    const list = fromSyllabus.length > 0 ? fromSyllabus : getSubjectsForClassIds(levelIds);
    return Array.from(new Set(list));
  };

  const selectedClass = classes.find(c => c.id === form.class_id) || null;
  const classStreams = (selectedClass?.streams || []).filter(Boolean);
  // Subjects for a school class come from the system-admin syllabus for the
  // matching library class level, exactly like the library class selector.
  const availableSubjects: Array<{ id: string; name: string }> = selectedClass
    ? subjectsForLevels([matchClassLevelId(selectedClass.name)]).map(name => ({ id: name, name }))
    : [];

  const typeLabel = (id: string) => resourceTypes.find(t => t.id === id)?.name || id.replace(/_/g, ' ');

  // Library taxonomy classes/subjects (used only for Public Library publishing).
  // Subjects MUST come from the system-admin syllabus for the selected classes,
  // never from the school's own subject list.
  const libraryClassOptions = getClassLevelsForCategory(schoolCategory);
  const librarySubjectOptions = subjectsForLevels(libClasses);

  const toggleLibClass = (id: string) =>
    setLibClasses(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      const allowed = subjectsForLevels(next);
      setLibSubjects(s => s.filter(x => allowed.includes(x)));
      return next;
    });
  const toggleLibSubject = (name: string) =>
    setLibSubjects(prev => prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name]);


  const libraryStepComplete = Boolean(
    form.title.trim() && form.resource_type && file && libClasses.length > 0 && libSubjects.length > 0
  );
  const schoolStepComplete = Boolean(form.title.trim() && form.resource_type && form.class_id);
  const canSubmit = publishTo === 'all'
    ? libraryStepComplete && schoolStepComplete
    : publishTo === 'library' ? libraryStepComplete : schoolStepComplete;

  const showLibrary = publishTo !== 'school' && (publishTo !== 'all' || step === 1);
  const showSchool = publishTo !== 'library' && (publishTo !== 'all' || step === 2);
  const showShared = publishTo === 'school' || showLibrary;


  const uploadResource = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    const toLibrary = publishTo === 'library' || publishTo === 'all';
    const toSchool = publishTo === 'school' || publishTo === 'all';
    if (toLibrary && (libClasses.length === 0 || libSubjects.length === 0 || !form.resource_type)) {
      toast.error('Public Library publishing needs at least one class, one subject and a resource type');
      return;
    }
    setUploading(true);

    let filePath: string | null = null;
    let fileSize: number | null = null;
    let libraryPath: string | null = null;

    if (file) {
      try {
        const ext = file.name.split('.').pop();
        const stamp = `${Date.now()}`;
        if (toSchool) {
          const path = `${schoolId}/${stamp}.${ext}`;
          await uploadToR2('school-resources', path, file, file.type);
          filePath = path;
        }
        if (toLibrary) {
          const path = `resources/${stamp}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          await uploadToR2('library-resources', path, file, file.type);
          libraryPath = path;
        }
        fileSize = file.size;
      } catch (err) {
        toast.error('File upload failed'); setUploading(false); return;
      }
    }

    const cls = classes.find(c => c.id === form.class_id);

    if (toSchool) {
      const { data: authUser } = await supabase.auth.getUser();
      const { error } = await (supabase.from('school_resources') as any).insert({
        school_id: schoolId,
        uploaded_by: authUser?.user?.id ?? null,
        file_type: file?.type || null,
        title: form.title.trim(),
        description: form.description.trim() || null,

        subject: form.subject.trim() || null,
        class_id: form.class_id || null,
        class_name: cls?.name || null,
        stream: (cls?.streams || []).length > 0 ? form.stream : null,
        resource_type: form.resource_type,
        term: form.term,
        file_path: filePath,
        file_size: fileSize,
        is_free: form.is_free,
        is_public: form.is_public,
        price: form.is_free ? 0 : form.price,
      });
      if (error) { toast.error('Failed to save school resource'); setUploading(false); return; }
    }

    if (toLibrary) {
      if (!libraryPath) { toast.error('A file is required to publish to the Public Library'); setUploading(false); return; }
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      const { data: inserted, error } = await (supabase.from('resources') as any).insert({
        title: form.title.trim(),
        description: form.description.trim() || null,
        education_level: schoolLevel || null,
        class_level: libClasses[0],
        class_levels: libClasses,
        subject: libSubjects[0],
        subjects: libSubjects,
        resource_type: form.resource_type,
        term: form.term,
        file_path: libraryPath,
        file_type: file?.type || null,
        file_size: fileSize,
        status: 'approved',
        uploader_id: uid,
        owner_user_id: uid,
        published_school_id: schoolId,
        published_as: 'school',
        public_library: true,
        source_type: source.source_type,
        source_name: source.source_name,
        source_ref_id: source.source_ref_id,
        school_class_ids: toSchool && form.class_id ? [form.class_id] : [],
        streams: toSchool && (cls?.streams || []).length > 0 && form.stream !== 'All' ? [form.stream] : [],
        is_free: form.is_free,
        is_public: true,
        price: form.is_free ? 0 : form.price,
      }).select('id').single();
      if (error) { toast.error(error.message || 'Failed to publish to the Public Library'); setUploading(false); return; }
      const savedId = (inserted as any)?.id;
      if (savedId && uid) {
        try { await persistAttachments(savedId, uid, attachments); } catch (e) { console.warn('attachments persist failed', e); }
        try { await persistRelations(savedId, related); } catch (e) { console.warn('relations persist failed', e); }
      }
    }

    toast.success(publishTo === 'all' ? 'Resource added to the school and the Public Library' : 'Resource added');
    setForm({ title: '', description: '', subject: '', class_id: '', stream: 'All', resource_type: resourceTypes[0]?.id || '', is_free: true, is_public: false, price: 0, term: 'all' });
    setLibClasses([]); setLibSubjects([]); setPublishTo('school'); setStep(1);
    setSource({ source_type: null, source_name: null, source_ref_id: null });
    setAttachments([]); setRelated([]);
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

  const bucketFor = (res: Resource) => (res.origin === 'library' ? 'library-resources' : 'school-resources') as
    'library-resources' | 'school-resources';

  /** Optimistically bump a counter, then persist it for school-owned rows. */
  const bump = (id: string, stat: 'preview' | 'share' | 'download', origin?: 'school' | 'library') => {
    const field = stat === 'preview' ? 'preview_count' : stat === 'share' ? 'share_count' : 'download_count';
    setResources(prev => prev.map(r => (r.id === id ? { ...r, [field]: ((r as any)[field] || 0) + 1 } : r)));
    if (origin !== 'library') {
      void (supabase as any).rpc('increment_school_resource_stat', { _resource_id: id, _stat: stat }).then(() => {}, () => {});
    }
  };

  const openPreview = (res: Resource) => {
    if (!res.file_path) return;
    setPreviewResource(res);
    bump(res.id, 'preview', res.origin);
  };

  const downloadResource = async (res: Resource) => {
    if (!res.file_path) return;
    try {
      const url = await getR2OrSignedUrl(bucketFor(res), res.file_path, 3600);
      if (!url) throw new Error('No URL');
      const blob = await (await fetch(url)).blob();
      const ext = (res.file_path.split('.').pop() || '').toLowerCase();
      const hasExt = /\.[A-Za-z0-9]+$/.test(res.title || '');
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = hasExt ? res.title : ext ? `${res.title}.${ext}` : res.title;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
      bump(res.id, 'download', res.origin);
    } catch {
      toast.error('Download failed');
    }
  };

  const filtered = resources.filter(r => {
    const matchSearch = r.title.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === 'all' || r.resource_type === filterType;
    const isAdminUpload = !!r.uploader_id && adminIds.includes(r.uploader_id);
    const matchUploader = uploaderFilter === 'all'
      || (uploaderFilter === 'admin' ? isAdminUpload : !isAdminUpload);
    return matchSearch && matchType && matchUploader;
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
                <Label>Publish To</Label>
                <Select value={publishTo} onValueChange={v => { setPublishTo(v as any); setStep(1); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="school">School Only</SelectItem>
                    <SelectItem value="library">Public Library</SelectItem>
                    <SelectItem value="all">All (school and library)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  The school always stays the owner. Library publishing only makes it discoverable.
                </p>
              </div>

              {publishTo === 'all' && (
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant={step === 1 ? 'default' : 'outline'} size="sm" onClick={() => setStep(1)}>
                    1. Public Library {libraryStepComplete && '✓'}
                  </Button>
                  <Button type="button" variant={step === 2 ? 'default' : 'outline'} size="sm"
                    disabled={!libraryStepComplete} onClick={() => setStep(2)}>
                    2. School Only {schoolStepComplete && '✓'}
                  </Button>
                </div>
              )}

              {showShared && (
                <>
                  <div>
                    <Label>Title *</Label>
                    <Input placeholder="Resource title" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>Type</Label>
                      <Select value={form.resource_type} onValueChange={v => setForm(p => ({ ...p, resource_type: v }))}>
                        <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                        <SelectContent>
                          {resourceTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Term</Label>
                      <Select value={form.term} onValueChange={v => setForm(p => ({ ...p, term: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {TERMS.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                          <SelectItem value="all">All Terms</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </>
              )}

              {showSchool && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>Class *</Label>
                      <Select value={form.class_id} onValueChange={v => setForm(p => ({ ...p, class_id: v, stream: 'All', subject: '' }))}>
                        <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                        <SelectContent>
                          {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    {classStreams.length > 0 && (
                      <div>
                        <Label>Stream</Label>
                        <Select value={form.stream} onValueChange={v => setForm(p => ({ ...p, stream: v, subject: '' }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="All">All</SelectItem>
                            {classStreams.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                  {form.class_id && (
                    <div>
                      <Label>Subject</Label>
                      <Select value={form.subject} onValueChange={v => setForm(p => ({ ...p, subject: v }))}>
                        <SelectTrigger><SelectValue placeholder={availableSubjects.length ? 'Select subject' : 'No subjects assigned to this class'} /></SelectTrigger>
                        <SelectContent>
                          {availableSubjects.map(s => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div>
                    <Label>Description</Label>
                    <Textarea placeholder="Brief description" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} />
                  </div>
                </>
              )}


              {showLibrary && (
                <div className="space-y-3 rounded-lg border p-3">
                  <p className="text-sm font-medium">Public Library classification</p>
                  <div className="space-y-1">
                    <Label className="text-xs">Classes *</Label>
                    <div className="grid grid-cols-2 gap-2 p-2 rounded-md border bg-muted/30 max-h-40 overflow-y-auto">
                      {libraryClassOptions.map(c => (
                        <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                          <Checkbox checked={libClasses.includes(c.id)} onCheckedChange={() => toggleLibClass(c.id)} />
                          <span>{c.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Subjects *</Label>
                    <div className="grid grid-cols-2 gap-2 p-2 rounded-md border bg-muted/30 max-h-40 overflow-y-auto">
                      {librarySubjectOptions.length === 0 ? (
                        <p className="text-xs text-muted-foreground col-span-full">Select a library class first to see its subjects.</p>
                      ) : librarySubjectOptions.map(s => (
                        <label key={s} className="flex items-center gap-2 text-sm cursor-pointer">
                          <Checkbox checked={libSubjects.includes(s)} onCheckedChange={() => toggleLibSubject(s)} />
                          <span>{s}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {showShared && (
                <div>
                  <Label>File {publishTo !== 'school' && '*'}</Label>
                  <Input type="file" onChange={e => setFile(e.target.files?.[0] || null)} />
                  {file && <p className="text-xs text-muted-foreground mt-1">{file.name}</p>}
                </div>
              )}

              {showLibrary && (
                <div className="space-y-3">
                  <ResourceSourcePicker value={source} onChange={setSource} />
                  <ResourceAttachmentsEditor value={attachments} onChange={setAttachments} />
                  <RelatedResourcesPicker value={related} onChange={setRelated} />
                </div>
              )}

              {(showShared || publishTo === 'all') && (

                <>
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
                </>
              )}

              {showSchool && (
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Public (visible to all users)</Label>
                    <p className="text-xs text-muted-foreground">If off, only registered learners can see it</p>
                  </div>
                  <Switch checked={form.is_public} onCheckedChange={v => setForm(p => ({ ...p, is_public: v }))} />
                </div>
              )}

              {publishTo === 'all' && step === 1 ? (
                <Button type="button" className="w-full" disabled={!libraryStepComplete} onClick={() => setStep(2)}>
                  Next: School details
                </Button>
              ) : (
                <div className="flex gap-2">
                  {publishTo === 'all' && (
                    <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(1)}>Back</Button>
                  )}
                  <Button onClick={uploadResource} className="flex-1" disabled={uploading || !canSubmit}>
                    {uploading ? 'Uploading...' : 'Add Resource'}
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search resources..." className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={uploaderFilter} onValueChange={v => setUploaderFilter(v as any)}>
          <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All uploads</SelectItem>
            <SelectItem value="admin">Admin uploads</SelectItem>
            <SelectItem value="teacher">Teachers' uploads</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {resourceTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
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


      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">{resources.length === 0 ? 'No resources yet. Upload notes, homework, or exams.' : 'No resources match your filter.'}</p>
          </CardContent>
        </Card>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map(res => (
            <div key={res.id} className="space-y-1">
              <SchoolResourceCard
                resource={{
                  id: res.id,
                  title: res.title,
                  subject: res.subject,
                  class_name: res.class_name,
                  resource_type: res.resource_type,
                  file_path: res.file_path,
                  file_type: res.file_type ?? null,
                  file_size: res.file_size ?? null,
                  thumbnail_path: res.thumbnail_path ?? null,
                  preview_count: res.preview_count ?? 0,
                  share_count: res.share_count ?? 0,
                  download_count: res.download_count ?? 0,
                }}
                uploaderName={res.uploader_id ? (uploaderNames[res.uploader_id] || 'By School Administration') : 'By School Administration'}
                shareUrl={`${window.location.origin}/schools?resource=${res.id}`}
                onPreview={() => openPreview(res)}
                onDownload={() => downloadResource(res)}
                onShared={() => bump(res.id, 'share', res.origin)}
              />
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/studio/analytics?resource=${res.id}`)} title="View analytics">
                  <BarChart3 className="h-3.5 w-3.5" />
                </Button>
                {res.origin !== 'library' && (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteResource(res.id, res.file_path)} title="Delete">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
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
                      <span>{typeLabel(res.resource_type)}</span>
                      {res.subject && <span> • {res.subject}</span>}
                      {res.class_name && <span> • {res.class_name}</span>}
                      {res.stream && res.stream !== 'All' && <span> ({res.stream})</span>}
                      <span> • {res.download_count} downloads</span>
                      {res.uploader_id && (
                        <span> • By: {uploaderNames[res.uploader_id] || '—'}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {res.file_path && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openPreview(res)} title="Preview">
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/studio/analytics?resource=${res.id}`)} title="View analytics">
                      <BarChart3 className="h-3.5 w-3.5" />
                    </Button>
                    {res.origin !== 'library' && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteResource(res.id, res.file_path)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

      )}

      {previewResource && (
        <ResourcePreview
          bucket={bucketFor(previewResource)}
          resource={{
            id: previewResource.id,
            title: previewResource.title,
            class_level: previewResource.class_name || '',
            resource_type: previewResource.resource_type,
            subject: previewResource.subject || '',
            source_name: previewResource.uploader_id ? (uploaderNames[previewResource.uploader_id] || 'School Administration') : 'School Administration',
            file_path: previewResource.file_path || '',
            file_type: previewResource.file_type || '',
            file_size: previewResource.file_size || 0,
            created_at: previewResource.created_at,
            download_count: previewResource.download_count || 0,
          }}
          onClose={() => setPreviewResource(null)}
          onDownload={() => void downloadResource(previewResource)}
        />
      )}
    </div>
  );
};
