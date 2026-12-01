import { useNavigationState } from '@/hooks/useNavigationState';
import { useResourceHistoryState } from '@/hooks/useResourceHistoryState';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { FileText } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { CLASS_LEVELS_BY_EDUCATION, RESOURCE_TYPES, TERMS, type EducationLevel } from '@/lib/constants';
import { useSyllabusSubjects, useSyllabusThemes, useSyllabusTopics } from '@/hooks/useSyllabus';
import { useResourceTypeFilters } from '@/hooks/useResourceTypeFilters';
import PaginationControls from '@/components/ui/pagination-controls';
import { usePagination, PUBLIC_PAGE_SIZE } from '@/hooks/usePagination';
import { useToast } from '@/hooks/use-toast';
import SchoolResourceCard from '@/components/schools/SchoolResourceCard';
import ResourcePreview from '@/components/library/ResourcePreview';

interface Props { schoolId: string; }

interface SchoolResource {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_id: string | null;
  class_name: string | null;
  resource_type: string;
  paper_category: string | null;
  file_path: string | null;
  file_type: string | null;
  file_size: number | null;
  thumbnail_path: string | null;
  is_free: boolean;
  created_at: string;
  teacher_id: string | null;
  uploaded_by: string | null;
  term: string | null;
  theme: string | null;
  topic: string | null;
  download_count: number | null;
  preview_count: number | null;
  share_count: number | null;
}

interface UploaderInfo {
  name: string;
  photo_url: string | null;
}

const RESOURCE_TYPES_WITH_TOPICS = new Set(['lesson_notes', 'video_lessons', 'schemes_of_work', 'reading_books']);

const SchoolResourcesPublicTab = ({ schoolId }: Props) => {
  const [resources, setResources] = useState<SchoolResource[]>([]);
  const [uploaders, setUploaders] = useState<Record<string, UploaderInfo>>({});
  const [schoolSubjects, setSchoolSubjects] = useState<string[]>([]);
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewResource, setPreviewResource] = useResourceHistoryState<SchoolResource>("components/schools/tabs/SchoolResourcesPublicTab.tsx", "school_resources");

  const [selectedClass, setSelectedClass] = useNavigationState<string>("components/schools/tabs/SchoolResourcesPublicTab.tsx.selectedClass", 'all');
  const [selectedResourceType, setSelectedResourceType] = useNavigationState<string>("components/schools/tabs/SchoolResourcesPublicTab.tsx.selectedResourceType", 'all');
  const [selectedSubject, setSelectedSubject] = useNavigationState<string>("components/schools/tabs/SchoolResourcesPublicTab.tsx.selectedSubject", 'all');
  const [selectedTerm, setSelectedTerm] = useNavigationState<string>("components/schools/tabs/SchoolResourcesPublicTab.tsx.selectedTerm", 'all');
  const [selectedPaperCategory, setSelectedPaperCategory] = useNavigationState<string>("components/schools/tabs/SchoolResourcesPublicTab.tsx.selectedPaperCategory", 'all');
  const [selectedTheme, setSelectedTheme] = useNavigationState<string>("components/schools/tabs/SchoolResourcesPublicTab.tsx.selectedTheme", 'all');
  const [selectedTopic, setSelectedTopic] = useNavigationState<string>("components/schools/tabs/SchoolResourcesPublicTab.tsx.selectedTopic", 'all');

  const { toast } = useToast();

  // Load school + resources + school-defined subjects
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [{ data: school }, { data: rows }, { data: subjectRows }] = await Promise.all([
        supabase.from('schools').select('education_level').eq('id', schoolId).maybeSingle(),
        (supabase as any)
          .from('school_resources')
          .select('id, title, description, subject, class_id, class_name, resource_type, paper_category, file_path, file_type, file_size, thumbnail_path, is_free, created_at, teacher_id, uploaded_by, term, theme, topic, download_count, preview_count, share_count')
          .eq('school_id', schoolId)
          .eq('is_public', true)
          .eq('is_free', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('school_subjects')
          .select('name')
          .eq('school_id', schoolId)
          .eq('is_active', true)
          .order('display_order')
          .order('name'),
      ]);
      if (cancelled) return;
      setEducationLevel((school?.education_level as EducationLevel | null) ?? null);
      setSchoolSubjects([...new Set(((subjectRows as any[]) || []).map((s) => s.name).filter(Boolean))]);
      const list = (rows as SchoolResource[]) || [];
      setResources(list);

      const teacherIds = [...new Set(list.map(r => r.teacher_id).filter(Boolean))] as string[];
      const userIds = [...new Set(list.map(r => r.uploaded_by).filter(Boolean))] as string[];

      const [teacherRes, teacherByUserRes, adminRes] = await Promise.all([
        teacherIds.length
          ? supabase.from('school_teachers').select('id, full_name, display_title, photo_url').in('id', teacherIds)
          : Promise.resolve({ data: [] as any[] }),
        userIds.length
          ? supabase.from('school_teachers').select('user_id, full_name, display_title, photo_url').eq('school_id', schoolId).in('user_id', userIds)
          : Promise.resolve({ data: [] as any[] }),
        userIds.length
          ? supabase.from('school_administrators').select('user_id, name, role_title, photo_url').eq('school_id', schoolId).in('user_id', userIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);
      if (cancelled) return;

      const map: Record<string, UploaderInfo> = {};
      ((teacherRes.data as any[]) || []).forEach((t) => {
        map[t.id] = { name: `By ${t.display_title ? `${t.display_title} ` : 'Teacher '}${t.full_name}`.trim(), photo_url: t.photo_url ?? null };
      });
      ((teacherByUserRes.data as any[]) || []).forEach((t) => {
        if (!t.user_id) return;
        map[t.user_id] = { name: `By ${t.display_title ? `${t.display_title} ` : 'Teacher '}${t.full_name}`.trim(), photo_url: t.photo_url ?? null };
      });
      ((adminRes.data as any[]) || []).forEach((a) => {
        if (!a.user_id || map[a.user_id]) return;
        map[a.user_id] = { name: `By ${a.role_title ? `${a.role_title} ` : ''}${a.name}`.trim(), photo_url: a.photo_url ?? null };
      });
      setUploaders(map);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [schoolId]);

  const availableClasses = useMemo(
    () => educationLevel ? CLASS_LEVELS_BY_EDUCATION[educationLevel] || [] : [],
    [educationLevel],
  );

  const classIdToName = useMemo(() => {
    const m: Record<string, string> = {};
    (availableClasses as any[]).forEach(c => { m[c.id] = c.name; });
    return m;
  }, [availableClasses]);

  // Subjects come from the subjects the school defined in its dashboard.
  // Fall back to the library syllabus only when the school has none configured.
  const { subjects: syllabusSubjects } = useSyllabusSubjects(selectedClass !== 'all' ? selectedClass : undefined);
  const subjectOptions = useMemo(() => {
    if (schoolSubjects.length > 0) return schoolSubjects;
    return syllabusSubjects.map(s => s.name);
  }, [schoolSubjects, syllabusSubjects]);

  const matchedSubjectId = useMemo(() => {
    if (selectedSubject === 'all') return undefined;
    return syllabusSubjects.find(s => s.name === selectedSubject)?.id;
  }, [syllabusSubjects, selectedSubject]);
  const { themes } = useSyllabusThemes(matchedSubjectId, selectedTerm !== 'all' ? selectedTerm : undefined);
  const matchedThemeId = useMemo(() => {
    if (selectedTheme === 'all') return undefined;
    return themes.find(t => t.name === selectedTheme)?.id;
  }, [themes, selectedTheme]);
  const { topics } = useSyllabusTopics(
    matchedSubjectId,
    selectedTerm !== 'all' ? selectedTerm : undefined,
    matchedThemeId,
  );

  const showThemeTopic = RESOURCE_TYPES_WITH_TOPICS.has(selectedResourceType);
  const isPastPapers = selectedResourceType === 'past_papers';

  // Past-paper sub categories (BOT / MID / EOT, plus UNEB / MOCK where applicable)
  const { options: paperCategoryOptions } = useResourceTypeFilters(
    isPastPapers ? 'past_papers' : null,
    'paper_category',
    selectedClass !== 'all' ? [selectedClass] : null,
  );

  // Filtering
  const filtered = useMemo(() => {
    return resources.filter(r => {
      if (selectedClass !== 'all') {
        const name = classIdToName[selectedClass];
        if (r.class_id !== selectedClass && r.class_name !== name) return false;
      }
      if (selectedResourceType !== 'all' && r.resource_type !== selectedResourceType) return false;
      if (selectedSubject !== 'all' && r.subject !== selectedSubject) return false;
      if (selectedTerm !== 'all' && r.term !== selectedTerm) return false;
      if (isPastPapers && selectedPaperCategory !== 'all' && r.paper_category !== selectedPaperCategory) return false;
      if (showThemeTopic) {
        if (selectedTheme !== 'all' && r.theme !== selectedTheme) return false;
        if (selectedTopic !== 'all' && r.topic !== selectedTopic) return false;
      }
      return true;
    });
  }, [resources, selectedClass, selectedResourceType, selectedSubject, selectedTerm, selectedPaperCategory, selectedTheme, selectedTopic, showThemeTopic, isPastPapers, classIdToName]);

  const { page, setPage, totalPages, pageItems, total } = usePagination(filtered, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey: `${schoolId}:${selectedClass}:${selectedResourceType}:${selectedSubject}:${selectedTerm}:${selectedPaperCategory}:${selectedTheme}:${selectedTopic}`,
  });

  const handleResourceTypeChange = (v: string) => {
    setSelectedResourceType(v);
    setSelectedPaperCategory('all');
    setSelectedTheme('all');
    setSelectedTopic('all');
  };
  const handleClassChange = (v: string) => {
    setSelectedClass(v);
    setSelectedTheme('all');
    setSelectedTopic('all');
  };
  const handleSubjectChange = (v: string) => {
    setSelectedSubject(v);
    setSelectedTheme('all');
    setSelectedTopic('all');
  };
  const handleTermChange = (v: string) => {
    setSelectedTerm(v);
    setSelectedTheme('all');
    setSelectedTopic('all');
  };

  /** Optimistically bump a counter, then persist it. */
  const bump = useCallback(async (id: string, stat: 'preview' | 'share' | 'download') => {
    const field = stat === 'preview' ? 'preview_count' : stat === 'share' ? 'share_count' : 'download_count';
    setResources(prev => prev.map(r => r.id === id ? { ...r, [field]: (r[field as keyof SchoolResource] as number | null || 0) + 1 } as SchoolResource : r));
    try {
      await (supabase as any).rpc('increment_school_resource_stat', { _resource_id: id, _stat: stat });
    } catch {}
  }, []);

  const openPreview = (r: SchoolResource) => {
    if (!r.file_path) return;
    setPreviewResource(r);
    bump(r.id, 'preview');
  };

  const downloadResource = async (r: SchoolResource) => {
    if (!r.file_path) return;
    try {
      const { getR2OrSignedUrl } = await import('@/lib/r2');
      const url = await getR2OrSignedUrl('school-resources', r.file_path, 3600);
      if (!url) throw new Error('No URL');
      const res = await fetch(url);
      const blob = await res.blob();
      const ext = (r.file_path.split('.').pop() || '').toLowerCase();
      const titleHasExt = /\.[A-Za-z0-9]+$/.test(r.title || '');
      const fileName = titleHasExt ? r.title : ext ? `${r.title}.${ext}` : r.title;
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
      bump(r.id, 'download');
      toast({ title: 'Downloaded', description: r.title });
    } catch (e) {
      console.error(e);
      toast({ title: 'Download failed', variant: 'destructive' });
    }
  };

  const shareUrlFor = (r: SchoolResource) =>
    `${window.location.origin}${window.location.pathname}?tab=resources&resource=${r.id}`;

  const uploaderFor = (r: SchoolResource): UploaderInfo =>
    (r.teacher_id && uploaders[r.teacher_id]) ||
    (r.uploaded_by && uploaders[r.uploaded_by]) ||
    { name: 'By School Administration', photo_url: null };

  const filtersActive =
    selectedClass !== 'all' || selectedResourceType !== 'all' || selectedSubject !== 'all' ||
    selectedTerm !== 'all' || selectedPaperCategory !== 'all' || selectedTheme !== 'all' || selectedTopic !== 'all';

  return (
    <div className="min-h-[400px]">
      {/* Filter Bar */}
      <div className="sticky top-0 z-40 bg-card border-b border-border shadow-sm">
        <div className="container mx-auto px-2 py-2 max-w-7xl">
          <div className="flex items-center gap-1.5 lg:gap-2 overflow-x-auto lg:overflow-visible lg:flex-wrap pb-1 scrollbar-none">
            <Select value={selectedClass} onValueChange={handleClassChange}>
              <SelectTrigger className="h-8 text-xs min-w-[90px] w-auto flex-shrink-0">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Classes</SelectItem>
                {(availableClasses as any[]).map((c) => (
                  <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedResourceType} onValueChange={handleResourceTypeChange}>
              <SelectTrigger className="h-8 text-xs min-w-[100px] w-auto flex-shrink-0">
                <SelectValue placeholder="Resource Type" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Resources</SelectItem>
                {RESOURCE_TYPES.map((rt) => (
                  <SelectItem key={rt.id} value={rt.id} className="text-xs">{rt.name}</SelectItem>
                ))}
                <SelectItem value="homework" className="text-xs">Homework</SelectItem>
                <SelectItem value="holiday_package" className="text-xs">Holiday Package</SelectItem>
                <SelectItem value="exam" className="text-xs">Exam</SelectItem>
                <SelectItem value="quiz" className="text-xs">Quiz</SelectItem>
                <SelectItem value="syllabus" className="text-xs">Syllabus</SelectItem>
              </SelectContent>
            </Select>

            <Select value={selectedSubject} onValueChange={handleSubjectChange}>
              <SelectTrigger className="h-8 text-xs min-w-[90px] w-auto flex-shrink-0">
                <SelectValue placeholder="Subject" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Subjects</SelectItem>
                {subjectOptions.map(s => (
                  <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedTerm} onValueChange={handleTermChange}>
              <SelectTrigger className="h-8 text-xs min-w-[75px] w-auto flex-shrink-0">
                <SelectValue placeholder="Term" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Terms</SelectItem>
                {TERMS.map(t => (
                  <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {isPastPapers && paperCategoryOptions.length > 0 && (
              <Select value={selectedPaperCategory} onValueChange={setSelectedPaperCategory}>
                <SelectTrigger className="h-8 text-xs min-w-[110px] w-auto flex-shrink-0">
                  <SelectValue placeholder="Paper Category" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-[60]">
                  <SelectItem value="all" className="text-xs">All Papers</SelectItem>
                  {paperCategoryOptions.map(o => (
                    <SelectItem key={o.id} value={o.option_id} className="text-xs">{o.option_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {showThemeTopic && (
              <>
                <Select
                  value={selectedTheme}
                  onValueChange={(v) => { setSelectedTheme(v); setSelectedTopic('all'); }}
                  disabled={!matchedSubjectId || selectedTerm === 'all' || themes.length === 0}
                >
                  <SelectTrigger className="h-8 text-xs min-w-[90px] w-auto flex-shrink-0">
                    <SelectValue placeholder="Theme" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-[60]">
                    <SelectItem value="all" className="text-xs">All Themes</SelectItem>
                    {themes.map(t => (
                      <SelectItem key={t.id} value={t.name} className="text-xs">{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={selectedTopic}
                  onValueChange={setSelectedTopic}
                  disabled={!matchedSubjectId || selectedTerm === 'all' || topics.length === 0}
                >
                  <SelectTrigger className="h-8 text-xs min-w-[90px] w-auto flex-shrink-0">
                    <SelectValue placeholder="Topic" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-[60]">
                    <SelectItem value="all" className="text-xs">All Topics</SelectItem>
                    {topics.map(t => (
                      <SelectItem key={t.id} value={t.name} className="text-xs">{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}

            <div className="hidden lg:flex items-center ml-auto pl-2">
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {filtered.length} resource{filtered.length === 1 ? '' : 's'} found
              </span>
            </div>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-24 md:pb-6 max-w-7xl">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-56 bg-card border border-border/50 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">
              {filtersActive ? 'No resources match your filters.' : 'No public resources available yet.'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {pageItems.map((r) => {
                const up = uploaderFor(r);
                return (
                  <SchoolResourceCard
                    key={r.id}
                    resource={r}
                    uploaderName={up.name}
                    uploaderPhoto={up.photo_url}
                    shareUrl={shareUrlFor(r)}
                    onPreview={() => openPreview(r)}
                    onDownload={() => downloadResource(r)}
                    onShared={() => bump(r.id, 'share')}
                  />
                );
              })}
            </div>
            <div className="mt-4">
              <PaginationControls
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                totalItems={total}
                pageSize={PUBLIC_PAGE_SIZE}
              />
            </div>
          </>
        )}
      </main>

      {previewResource && (
        <ResourcePreview
          bucket="school-resources"
          resource={{
            id: previewResource.id,
            title: previewResource.title,
            class_level: previewResource.class_name || '',
            resource_type: previewResource.resource_type,
            subject: previewResource.subject || '',
            source_name: uploaderFor(previewResource).name.replace(/^By\s+/i, ''),
            file_path: previewResource.file_path || '',
            file_type: previewResource.file_type || '',
            file_size: previewResource.file_size || 0,
            created_at: previewResource.created_at,
            download_count: previewResource.download_count || 0,
          }}
          onClose={() => setPreviewResource(null)}
          onDownload={() => downloadResource(previewResource)}
        />
      )}
    </div>
  );
};

export default SchoolResourcesPublicTab;
