import { useState, useEffect, useMemo } from 'react';
import { FileText, FileSpreadsheet, FileImage, File as FileIco, Presentation, Eye, Download, Share2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { CLASS_LEVELS_BY_EDUCATION, RESOURCE_TYPES, TERMS, type EducationLevel } from '@/lib/constants';
import { useSyllabusSubjects, useSyllabusThemes, useSyllabusTopics } from '@/hooks/useSyllabus';
import PaginationControls from '@/components/ui/pagination-controls';
import { usePagination, PUBLIC_PAGE_SIZE } from '@/hooks/usePagination';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

interface Props { schoolId: string; }

interface SchoolResource {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_id: string | null;
  class_name: string | null;
  resource_type: string;
  file_path: string | null;
  file_size: number | null;
  is_free: boolean;
  created_at: string;
  teacher_id: string | null;
  term: string | null;
  theme: string | null;
  topic: string | null;
  download_count: number | null;
}

interface TeacherInfo {
  id: string;
  full_name: string;
  display_title: string | null;
  photo_url: string | null;
}

const RESOURCE_TYPES_WITH_TOPICS = new Set(['lesson_notes', 'video_lessons', 'schemes_of_work', 'reading_books']);

const getFileIcon = (path: string | null) => {
  const ext = (path?.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return { Icon: FileText, color: 'text-red-400', ext: 'PDF' };
  if (['doc', 'docx'].includes(ext)) return { Icon: FileText, color: 'text-blue-400', ext: ext.toUpperCase() };
  if (['xls', 'xlsx', 'csv'].includes(ext)) return { Icon: FileSpreadsheet, color: 'text-green-400', ext: ext.toUpperCase() };
  if (['ppt', 'pptx'].includes(ext)) return { Icon: Presentation, color: 'text-orange-400', ext: ext.toUpperCase() };
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return { Icon: FileImage, color: 'text-purple-400', ext: ext.toUpperCase() };
  return { Icon: FileIco, color: 'text-muted-foreground', ext: (ext || 'FILE').toUpperCase() };
};

const formatFileSize = (bytes: number | null) => {
  if (!bytes) return '';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const SchoolResourcesPublicTab = ({ schoolId }: Props) => {
  const [resources, setResources] = useState<SchoolResource[]>([]);
  const [teachers, setTeachers] = useState<Record<string, TeacherInfo>>({});
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedResourceType, setSelectedResourceType] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedTerm, setSelectedTerm] = useState<string>('all');
  const [selectedTheme, setSelectedTheme] = useState<string>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');

  const { toast } = useToast();
  const navigate = useNavigate();

  // Load school + resources
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [{ data: school }, { data: rows }] = await Promise.all([
        supabase.from('schools').select('education_level').eq('id', schoolId).maybeSingle(),
        supabase
          .from('school_resources')
          .select('id, title, description, subject, class_id, class_name, resource_type, file_path, file_size, is_free, created_at, teacher_id, term, theme, topic, download_count')
          .eq('school_id', schoolId)
          .eq('is_public', true)
          .eq('is_free', true)
          .order('created_at', { ascending: false }),
      ]);
      if (cancelled) return;
      setEducationLevel((school?.education_level as EducationLevel | null) ?? null);
      const list = (rows as SchoolResource[]) || [];
      setResources(list);

      const teacherIds = [...new Set(list.map(r => r.teacher_id).filter(Boolean))] as string[];
      if (teacherIds.length > 0) {
        const { data: teacherData } = await supabase
          .from('school_teachers')
          .select('id, full_name, display_title, photo_url')
          .in('id', teacherIds);
        if (!cancelled) {
          const map: Record<string, TeacherInfo> = {};
          (teacherData || []).forEach((t: any) => { map[t.id] = t; });
          setTeachers(map);
        }
      }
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

  // Syllabus for theme/topic depends on selected class + subject + term
  const { subjects: syllabusSubjects } = useSyllabusSubjects(selectedClass !== 'all' ? selectedClass : undefined);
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
      if (showThemeTopic) {
        if (selectedTheme !== 'all' && r.theme !== selectedTheme) return false;
        if (selectedTopic !== 'all' && r.topic !== selectedTopic) return false;
      }
      return true;
    });
  }, [resources, selectedClass, selectedResourceType, selectedSubject, selectedTerm, selectedTheme, selectedTopic, showThemeTopic, classIdToName]);

  const { page, setPage, totalPages, pageItems, total } = usePagination(filtered, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey: `${schoolId}:${selectedClass}:${selectedResourceType}:${selectedSubject}:${selectedTerm}:${selectedTheme}:${selectedTopic}`,
  });

  const handleResourceTypeChange = (v: string) => {
    setSelectedResourceType(v);
    setSelectedTheme('all');
    setSelectedTopic('all');
  };
  const handleClassChange = (v: string) => {
    setSelectedClass(v);
    setSelectedSubject('all');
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

  const openPreview = async (r: SchoolResource) => {
    if (!r.file_path) return;
    const { getR2OrSignedUrl } = await import('@/lib/r2');
    const url = await getR2OrSignedUrl('school-resources', r.file_path, 3600);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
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
      toast({ title: 'Downloaded', description: r.title });
    } catch (e) {
      console.error(e);
      toast({ title: 'Download failed', variant: 'destructive' });
    }
  };

  const shareResource = async (r: SchoolResource) => {
    const url = `${window.location.origin}/school/${schoolId}?resource=${r.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: r.title, url }); return; } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Link copied' });
    } catch {}
  };

  const filtersActive =
    selectedClass !== 'all' || selectedResourceType !== 'all' || selectedSubject !== 'all' ||
    selectedTerm !== 'all' || selectedTheme !== 'all' || selectedTopic !== 'all';

  return (
    <div className="min-h-[400px]">
      {/* Filter Bar */}
      <div className="sticky top-0 z-40 bg-card border-b border-border shadow-sm">
        <div className="container mx-auto px-2 py-2 max-w-6xl">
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

            <Select value={selectedSubject} onValueChange={handleSubjectChange} disabled={selectedClass === 'all'}>
              <SelectTrigger className="h-8 text-xs min-w-[90px] w-auto flex-shrink-0">
                <SelectValue placeholder={selectedClass === 'all' ? 'Pick class' : 'Subject'} />
              </SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                <SelectItem value="all" className="text-xs">All Subjects</SelectItem>
                {syllabusSubjects.map(s => (
                  <SelectItem key={s.id} value={s.name} className="text-xs">{s.name}</SelectItem>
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

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-24 md:pb-6 max-w-6xl">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {pageItems.map((r) => {
                const teacher = r.teacher_id ? teachers[r.teacher_id] : null;
                const { Icon, color, ext } = getFileIcon(r.file_path);
                return (
                  <div key={r.id} className="rounded-2xl overflow-hidden bg-card border border-border/50 shadow-md w-full">
                    {/* Top: preview area */}
                    <div className="p-2.5 pb-0 bg-slate-700">
                      <div
                        className="relative w-full h-28 rounded-xl overflow-hidden cursor-pointer bg-white border border-border/30 shadow-sm flex flex-col items-center justify-center gap-2"
                        onClick={() => openPreview(r)}
                      >
                        <Icon className={`h-14 w-14 ${color}`} />
                        <span className={`text-xs font-semibold ${color}`}>{ext}</span>
                      </div>
                    </div>

                    {/* Bottom: info panel */}
                    <div className="p-2.5 pt-2 space-y-1.5 bg-slate-700">
                      <div className="flex items-start gap-2.5">
                        <Avatar className="h-9 w-9 flex-shrink-0">
                          <AvatarImage src={teacher?.photo_url || ''} />
                          <AvatarFallback className="text-xs bg-primary/10 text-primary">
                            {teacher?.full_name?.split(' ').map(n => n[0]).slice(0, 2).join('') || 'T'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-sm leading-tight line-clamp-1 text-border">
                            {r.title}
                          </h3>
                          <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                            <span className="text-xs truncate text-slate-400">
                              {teacher?.full_name || 'Teacher'}
                              {teacher?.display_title ? `, ${teacher.display_title}` : ''}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {r.subject && (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                                {r.subject}
                              </span>
                            )}
                            {r.class_name && (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                                {r.class_name}
                              </span>
                            )}
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                              {(r.resource_type || '').replace(/_/g, ' ')}
                            </span>
                            {r.file_size ? (
                              <span className="text-[11px] text-slate-400">{formatFileSize(r.file_size)}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-1.5 border-t border-border/30 text-slate-400">
                        <button
                          onClick={() => openPreview(r)}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                          <span>Preview</span>
                        </button>
                        <button
                          onClick={() => shareResource(r)}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => downloadResource(r)}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Download className="h-4 w-4" />
                          <span>{r.download_count || 0}</span>
                        </button>
                      </div>
                    </div>
                  </div>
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
    </div>
  );
};

export default SchoolResourcesPublicTab;
