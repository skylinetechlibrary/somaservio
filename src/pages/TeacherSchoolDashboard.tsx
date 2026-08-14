import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {

  BookOpen,
  ClipboardList,
  Eye,
  FileUp,
  GraduationCap,
  KeyRound,
  MapPin,
  Plus,
  Radio,
  School,
  Upload,
  UserRound,
  Users,
  Video,
} from 'lucide-react';
import Navigation from '@/components/Navigation';
import { UserMenu } from '@/components/UserMenu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2 } from '@/lib/r2';
import { toast } from 'sonner';
import {
  getClassIdByName,
  getClassNameById,
  getClassNamesByIds,
  getSubjectsForClassId,
  getSubjectsForClassIds,
  mapClassNamesToIds,
  type SchoolClassOption,
} from '@/lib/school-taxonomy';

type TeacherSessionContext = {
  school: {
    id: string;
    name: string;
    slug?: string;
    school_code?: string;
    category?: string;
    district?: string;
    curriculum?: string;
    is_verified?: boolean;
    is_active?: boolean;
  };
  teacher: {
    id: string;
    full_name: string;
    school_id: string;
    teacher_uid?: string;
    subjects?: string[];
    class_ids?: string[];
    class_names?: string[];
    user_id?: string | null;
  };
};

interface LearnerRecord {
  id: string;
  full_name: string;
  learner_uid: string;
  class_name: string | null;
  status: string | null;
}

interface ResourceRecord {
  id: string;
  title: string;
  subject: string | null;
  class_name: string | null;
  resource_type: string;
}

interface LiveSessionRecord {
  id: string;
  title: string;
  subject: string;
  class_level: string;
  is_active: boolean | null;
}

const uniqueStrings = (values: Array<string | null | undefined>) => Array.from(
  new Set(
    values
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value)),
  ),
);

const normalizeTeacher = (
  teacher: TeacherSessionContext['teacher'],
): TeacherSessionContext['teacher'] => {
  const classIds = uniqueStrings([
    ...(teacher.class_ids || []),
    ...mapClassNamesToIds(teacher.class_names || []),
  ]);
  const classNames = uniqueStrings([
    ...getClassNamesByIds(classIds),
    ...(teacher.class_names || []),
  ]);
  const allowedSubjects = getSubjectsForClassIds(classIds);
  const selectedSubjects = uniqueStrings(teacher.subjects || []);
  const matchedSubjects = allowedSubjects.length > 0
    ? selectedSubjects.filter((subject) => allowedSubjects.includes(subject))
    : selectedSubjects;

  return {
    ...teacher,
    class_ids: classIds,
    class_names: classNames,
    subjects: matchedSubjects.length > 0 ? matchedSubjects : allowedSubjects,
  };
};

const buildAssignedClassOptions = (
  teacher: TeacherSessionContext['teacher'],
): SchoolClassOption[] => {
  const optionsById = uniqueStrings(teacher.class_ids || []).map((classId) => ({
    id: classId,
    name: getClassNameById(classId) || classId,
  }));

  const mappedNames = uniqueStrings(teacher.class_names || [])
    .filter((className) => !optionsById.some((option) => option.name === className))
    .map((className) => ({
      id: getClassIdByName(className) || className,
      name: className,
    }));

  return [...optionsById, ...mappedNames];
};

const getAllowedSubjectsForClass = (classId: string, teacherSubjects: string[]) => {
  const classSubjects = getSubjectsForClassId(classId);
  if (classSubjects.length === 0) {
    return teacherSubjects;
  }

  if (teacherSubjects.length === 0) {
    return classSubjects;
  }

  const matchedSubjects = teacherSubjects.filter((subject) => classSubjects.includes(subject));
  return matchedSubjects.length > 0 ? matchedSubjects : classSubjects;
};

const TeacherSchoolDashboard = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedSchoolId = searchParams.get('school_id');
  const [loading, setLoading] = useState(true);
  const [context, setContext] = useState<TeacherSessionContext | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [learners, setLearners] = useState<LearnerRecord[]>([]);
  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [personalResources, setPersonalResources] = useState<ResourceRecord[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionRecord[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [goLiveOpen, setGoLiveOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);

  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubject, setUploadSubject] = useState('');
  const [uploadClass, setUploadClass] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [liveTitle, setLiveTitle] = useState('');
  const [liveSubject, setLiveSubject] = useState('');
  const [liveClass, setLiveClass] = useState('');

  const [assignTitle, setAssignTitle] = useState('');
  const [assignSubject, setAssignSubject] = useState('');
  const [assignClass, setAssignClass] = useState('');
  const [assignDescription, setAssignDescription] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');

  useEffect(() => {
    const loadContext = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate('/auth', { replace: true });
          return;
        }

        const storedContext = localStorage.getItem('teacher_session_context');
        let parsedContext: TeacherSessionContext | null = null;
        if (storedContext) {
          try { parsedContext = JSON.parse(storedContext) as TeacherSessionContext; } catch { parsedContext = null; }
        }

        // A school_id in the URL (e.g. from "My Schools → Open") wins over any
        // cached context, and is always verified server-side below.
        const targetSchoolId = requestedSchoolId || parsedContext?.school?.id || null;

        if (!targetSchoolId) {
          toast.error('Please sign in again to load your school dashboard.');
          navigate('/auth', { replace: true });
          return;
        }

        let nextContext: TeacherSessionContext | null =
          parsedContext && parsedContext.school?.id === targetSchoolId
            ? { ...parsedContext, teacher: normalizeTeacher(parsedContext.teacher) }
            : null;

        const { data: freshContext, error: freshContextError } = await supabase.functions.invoke('learner-auth', {
          body: {
            action: 'teacher_context',
            school_id: targetSchoolId,
          },
        });

        if (!freshContextError && freshContext?.success !== false && freshContext?.teacher && freshContext?.school) {
          nextContext = {
            school: freshContext.school,
            teacher: normalizeTeacher(freshContext.teacher),
          };
        } else if (freshContextError || freshContext?.error) {
          console.error('Failed to refresh teacher context', freshContextError || freshContext?.error);
          if (requestedSchoolId) {
            // Server rejected the membership check for the requested school.
            toast.error('You are not an active teacher at this school.');
            navigate('/my-schools', { replace: true });
            return;
          }
        }

        if (!nextContext?.teacher?.school_id || nextContext.teacher.school_id !== nextContext.school.id) {
          localStorage.removeItem('teacher_session_context');
          localStorage.removeItem('teacher_active_school');
          toast.error('This teacher is not assigned to a school. Contact your administrator.');
          navigate(requestedSchoolId ? '/my-schools' : '/auth', { replace: true });
          return;
        }


        localStorage.setItem('teacher_session_context', JSON.stringify(nextContext));
        localStorage.setItem('teacher_active_school', JSON.stringify(nextContext.school));
        setContext(nextContext);
      } catch (error) {
        console.error('Unable to load teacher dashboard context', error);
        localStorage.removeItem('teacher_session_context');
        localStorage.removeItem('teacher_active_school');
        toast.error('Unable to load dashboard. Please sign in again.');
        navigate('/auth', { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void loadContext();
  }, [navigate, requestedSchoolId]);

  useEffect(() => {
    if (!context) {
      return;
    }

    void loadLearners();
    void loadResources();
    void loadLiveSessions();
  }, [context]);

  const loadLearners = async () => {
    if (!context) {
      return;
    }

    let query = supabase
      .from('school_learners')
      .select('id, full_name, learner_uid, class_name, status')
      .eq('school_id', context.school.id)
      .order('full_name');

    const assignedClassNames = uniqueStrings(context.teacher.class_names || []);
    if (assignedClassNames.length > 0) {
      query = query.in('class_name', assignedClassNames);
    }

    const { data, error } = await query;
    if (error) {
      console.error('Failed to load learners', error);
      return;
    }

    setLearners((data as LearnerRecord[]) || []);
  };

  const loadResources = async () => {
    if (!context) {
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();

    const [schoolRes, personalRes] = await Promise.all([
      supabase
        .from('school_resources')
        .select('id, title, subject, class_name, resource_type')
        .eq('school_id', context.school.id)
        .order('created_at', { ascending: false })
        .limit(50),
      user
        ? supabase
            .from('resources')
            .select('id, title, subject, class_level, resource_type, created_at')
            .is('published_school_id', null)
            .or(`uploader_id.eq.${user.id},uploaded_by_user_id.eq.${user.id}`)
            .order('created_at', { ascending: false })
            .limit(50)
        : Promise.resolve({ data: [], error: null } as any),
    ]);

    if (schoolRes.error) {
      console.error('Failed to load resources', schoolRes.error);
    } else {
      setResources((schoolRes.data as ResourceRecord[]) || []);
    }

    if (personalRes.error) {
      console.error('Failed to load personal resources', personalRes.error);
    } else {
      setPersonalResources(
        ((personalRes.data as any[]) || []).map((r) => ({
          id: r.id,
          title: r.title,
          subject: r.subject ?? null,
          class_name: r.class_level ?? null,
          resource_type: r.resource_type,
        })),
      );
    }
  };


  const loadLiveSessions = async () => {
    if (!context) {
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return;
    }

    const { data, error } = await supabase
      .from('live_sessions')
      .select('id, title, subject, class_level, is_active')
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) {
      console.error('Failed to load live sessions', error);
      return;
    }

    setLiveSessions((data as LiveSessionRecord[]) || []);
  };

  const assignedClassOptions = useMemo(
    () => (context ? buildAssignedClassOptions(context.teacher) : []),
    [context],
  );
  const teacherSubjects = useMemo(
    () => uniqueStrings(context?.teacher.subjects || []),
    [context],
  );
  const assignedClassNames = useMemo(
    () => assignedClassOptions.map((classOption) => classOption.name),
    [assignedClassOptions],
  );
  const uploadSubjectOptions = useMemo(
    () => (uploadClass ? getAllowedSubjectsForClass(uploadClass, teacherSubjects) : []),
    [uploadClass, teacherSubjects],
  );
  const liveSubjectOptions = useMemo(
    () => (liveClass ? getAllowedSubjectsForClass(liveClass, teacherSubjects) : []),
    [liveClass, teacherSubjects],
  );
  const assignmentSubjectOptions = useMemo(
    () => (assignClass ? getAllowedSubjectsForClass(assignClass, teacherSubjects) : []),
    [assignClass, teacherSubjects],
  );
  const selectedClassName = useMemo(
    () => assignedClassOptions.find((classOption) => classOption.id === selectedClass)?.name || '',
    [assignedClassOptions, selectedClass],
  );
  const filteredLearners = useMemo(
    () => (selectedClass ? learners.filter((learner) => learner.class_name === selectedClassName) : learners),
    [learners, selectedClass, selectedClassName],
  );
  const canUseTeacherActions = assignedClassOptions.length > 0;

  const resetUploadForm = () => {
    setUploadTitle('');
    setUploadClass('');
    setUploadSubject('');
    setUploadDescription('');
    setUploadFile(null);
  };

  const handleUploadResource = async () => {
    if (!context || !canUseTeacherActions) {
      toast.error('No classes are assigned to this teacher yet.');
      return;
    }

    const selectedClassOption = assignedClassOptions.find((classOption) => classOption.id === uploadClass);
    if (!uploadFile || !uploadTitle.trim() || !selectedClassOption || !uploadSubject) {
      toast.error('Please fill in all fields and select a file.');
      return;
    }

    if (uploadSubjectOptions.length > 0 && !uploadSubjectOptions.includes(uploadSubject)) {
      toast.error('Select a subject that belongs to the chosen class.');
      return;
    }

    setUploadLoading(true);
    try {
      const fileExt = uploadFile.name.split('.').pop();
      const filePath = `${context.school.id}/${Date.now()}.${fileExt}`;

      await uploadToR2('school-resources', filePath, uploadFile, uploadFile.type);


      const { error: insertError } = await supabase.from('school_resources').insert({
        title: uploadTitle.trim(),
        subject: uploadSubject,
        class_name: selectedClassOption.name,
        description: uploadDescription.trim() || null,
        file_path: filePath,
        file_size: uploadFile.size,
        teacher_id: context.teacher.id,
        school_id: context.school.id,
        resource_type: fileExt === 'pdf' ? 'notes' : 'document',
      });

      if (insertError) {
        throw insertError;
      }

      toast.success('Resource uploaded successfully');
      setUploadOpen(false);
      resetUploadForm();
      await loadResources();
    } catch (error) {
      console.error('Failed to upload resource', error);
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setUploadLoading(false);
    }
  };

  const handleGoLive = async () => {
    if (!context || !canUseTeacherActions) {
      toast.error('No classes are assigned to this teacher yet.');
      return;
    }

    const selectedClassOption = assignedClassOptions.find((classOption) => classOption.id === liveClass);
    if (!liveTitle.trim() || !selectedClassOption || !liveSubject) {
      toast.error('Please fill in all fields.');
      return;
    }

    if (liveSubjectOptions.length > 0 && !liveSubjectOptions.includes(liveSubject)) {
      toast.error('Select a subject that belongs to the chosen class.');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('Not authenticated');
      }

      const roomName = `${context.school.school_code}-${Date.now()}`;
      const { data, error } = await supabase
        .from('live_sessions')
        .insert({
          title: liveTitle.trim(),
          subject: liveSubject,
          class_level: selectedClassOption.name,
          teacher_id: user.id,
          room_name: roomName,
          school_id: context.school.id,
          restricted_to_school: true,
          is_active: true,
          started_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (error) {
        throw error;
      }

      toast.success('Live session started');
      setGoLiveOpen(false);
      setLiveTitle('');
      setLiveClass('');
      setLiveSubject('');
      navigate(`/host-live/${data.id}`);
    } catch (error) {
      console.error('Failed to start live session', error);
      toast.error(error instanceof Error ? error.message : 'Failed to start live session');
    }
  };

  const handleCreateAssignment = async () => {
    if (!context || !canUseTeacherActions) {
      toast.error('No classes are assigned to this teacher yet.');
      return;
    }

    const selectedClassOption = assignedClassOptions.find((classOption) => classOption.id === assignClass);
    if (!assignTitle.trim() || !selectedClassOption || !assignSubject) {
      toast.error('Please fill in all required fields.');
      return;
    }

    if (assignmentSubjectOptions.length > 0 && !assignmentSubjectOptions.includes(assignSubject)) {
      toast.error('Select a subject that belongs to the chosen class.');
      return;
    }

    try {
      const description = [assignDescription.trim(), assignDueDate ? `Due: ${assignDueDate}` : '']
        .filter(Boolean)
        .join('\n\n');

      const { error } = await supabase.from('school_resources').insert({
        title: `📝 ${assignTitle.trim()}`,
        subject: assignSubject,
        class_name: selectedClassOption.name,
        description: description || null,
        teacher_id: context.teacher.id,
        school_id: context.school.id,
        resource_type: 'assignment',
      });

      if (error) {
        throw error;
      }

      toast.success('Assignment created');
      setAssignmentOpen(false);
      setAssignTitle('');
      setAssignClass('');
      setAssignSubject('');
      setAssignDescription('');
      setAssignDueDate('');
      await loadResources();
    } catch (error) {
      console.error('Failed to create assignment', error);
      toast.error(error instanceof Error ? error.message : 'Failed to create assignment');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
          <div className="container mx-auto flex items-center justify-between px-4 py-3">
            <Skeleton className="h-6 w-40" />
            <UserMenu />
          </div>
        </header>
        <div className="container mx-auto space-y-4 px-4 py-6">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <Navigation />
      </div>
    );
  }

  if (!context) {
    return null;
  }

  const { school, teacher } = context;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold">Teacher Dashboard</h1>
              <p className="truncate text-xs text-muted-foreground">{school.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate(`/studio/videos/upload?returnTo=${encodeURIComponent('/teacher-dashboard')}`)}>
              <Plus className="h-4 w-4 mr-1" />
              Upload Video
            </Button>
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="container mx-auto space-y-4 px-4 py-4">
        <Card className="border-primary/20">
          <CardContent className="pb-3 pt-4">
            <div className="flex items-start gap-3">
              <div className="shrink-0 rounded-full bg-primary/10 p-2.5">
                <UserRound className="h-6 w-6 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-foreground">{teacher.full_name}</h2>
                  <Badge variant="secondary" className="text-xs">Teacher</Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{teacher.teacher_uid}</p>

                <div className="mt-3 space-y-2">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Assigned classes</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {assignedClassOptions.length > 0 ? assignedClassOptions.map((classOption) => (
                        <Badge key={classOption.id} variant="secondary" className="text-xs">{classOption.name}</Badge>
                      )) : (
                        <span className="text-xs text-muted-foreground">No classes assigned yet.</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Subjects</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {teacherSubjects.length > 0 ? teacherSubjects.map((subject) => (
                        <Badge key={subject} variant="outline" className="text-xs">{subject}</Badge>
                      )) : (
                        <span className="text-xs text-muted-foreground">Subjects will load from your assigned classes.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="h-auto flex-col gap-1.5 py-3" disabled={!canUseTeacherActions}>
                <Upload className="h-5 w-5 text-primary" />
                <span className="text-xs">Upload Resource</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Upload Resource</DialogTitle>
                <DialogDescription>Upload notes, homework, or exams for your assigned classes.</DialogDescription>
              </DialogHeader>
              <div className="mt-2 space-y-3">
                <div>
                  <Label>Title</Label>
                  <Input value={uploadTitle} onChange={(event) => setUploadTitle(event.target.value)} placeholder="e.g. Chapter 5 Notes" />
                </div>
                <div>
                  <Label>Class</Label>
                  <Select value={uploadClass} onValueChange={(value) => { setUploadClass(value); setUploadSubject(''); }}>
                    <SelectTrigger><SelectValue placeholder="Select assigned class" /></SelectTrigger>
                    <SelectContent>
                      {assignedClassOptions.map((classOption) => (
                        <SelectItem key={classOption.id} value={classOption.id}>{classOption.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Select value={uploadSubject} onValueChange={setUploadSubject} disabled={!uploadClass}>
                    <SelectTrigger><SelectValue placeholder={uploadClass ? 'Select subject' : 'Select class first'} /></SelectTrigger>
                    <SelectContent>
                      {uploadSubjectOptions.length > 0 ? uploadSubjectOptions.map((subject) => (
                        <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                      )) : (
                        <SelectItem value="__no_subject" disabled>No subjects available</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Description (optional)</Label>
                  <Textarea value={uploadDescription} onChange={(event) => setUploadDescription(event.target.value)} placeholder="Brief description" rows={2} />
                </div>
                <div>
                  <Label>File</Label>
                  <Input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.png" onChange={(event) => setUploadFile(event.target.files?.[0] || null)} />
                </div>
                <Button onClick={handleUploadResource} disabled={uploadLoading} className="w-full">
                  {uploadLoading ? 'Uploading...' : 'Upload'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={goLiveOpen} onOpenChange={setGoLiveOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="h-auto flex-col gap-1.5 py-3" disabled={!canUseTeacherActions}>
                <Video className="h-5 w-5 text-destructive" />
                <span className="text-xs">Go Live</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Start Live Class</DialogTitle>
                <DialogDescription>Start a live class for one of your assigned classes.</DialogDescription>
              </DialogHeader>
              <div className="mt-2 space-y-3">
                <div>
                  <Label>Session Title</Label>
                  <Input value={liveTitle} onChange={(event) => setLiveTitle(event.target.value)} placeholder="e.g. Math Revision" />
                </div>
                <div>
                  <Label>Class</Label>
                  <Select value={liveClass} onValueChange={(value) => { setLiveClass(value); setLiveSubject(''); }}>
                    <SelectTrigger><SelectValue placeholder="Select assigned class" /></SelectTrigger>
                    <SelectContent>
                      {assignedClassOptions.map((classOption) => (
                        <SelectItem key={classOption.id} value={classOption.id}>{classOption.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Select value={liveSubject} onValueChange={setLiveSubject} disabled={!liveClass}>
                    <SelectTrigger><SelectValue placeholder={liveClass ? 'Select subject' : 'Select class first'} /></SelectTrigger>
                    <SelectContent>
                      {liveSubjectOptions.length > 0 ? liveSubjectOptions.map((subject) => (
                        <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                      )) : (
                        <SelectItem value="__no_live_subject" disabled>No subjects available</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleGoLive} className="w-full bg-destructive hover:bg-destructive/90">
                  <Radio className="mr-2 h-4 w-4" /> Start Live
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={assignmentOpen} onOpenChange={setAssignmentOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="h-auto flex-col gap-1.5 py-3" disabled={!canUseTeacherActions}>
                <ClipboardList className="h-5 w-5 text-primary" />
                <span className="text-xs">Assignment</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Assignment</DialogTitle>
                <DialogDescription>Set homework or tasks for your assigned classes.</DialogDescription>
              </DialogHeader>
              <div className="mt-2 space-y-3">
                <div>
                  <Label>Title</Label>
                  <Input value={assignTitle} onChange={(event) => setAssignTitle(event.target.value)} placeholder="e.g. Math Homework Week 5" />
                </div>
                <div>
                  <Label>Class</Label>
                  <Select value={assignClass} onValueChange={(value) => { setAssignClass(value); setAssignSubject(''); }}>
                    <SelectTrigger><SelectValue placeholder="Select assigned class" /></SelectTrigger>
                    <SelectContent>
                      {assignedClassOptions.map((classOption) => (
                        <SelectItem key={classOption.id} value={classOption.id}>{classOption.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Select value={assignSubject} onValueChange={setAssignSubject} disabled={!assignClass}>
                    <SelectTrigger><SelectValue placeholder={assignClass ? 'Select subject' : 'Select class first'} /></SelectTrigger>
                    <SelectContent>
                      {assignmentSubjectOptions.length > 0 ? assignmentSubjectOptions.map((subject) => (
                        <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                      )) : (
                        <SelectItem value="__no_assignment_subject" disabled>No subjects available</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Instructions</Label>
                  <Textarea value={assignDescription} onChange={(event) => setAssignDescription(event.target.value)} placeholder="Describe the assignment..." rows={3} />
                </div>
                <div>
                  <Label>Due Date (optional)</Label>
                  <Input type="date" value={assignDueDate} onChange={(event) => setAssignDueDate(event.target.value)} />
                </div>
                <Button onClick={handleCreateAssignment} className="w-full">Create Assignment</Button>
              </div>
            </DialogContent>
          </Dialog>

          {school.slug ? (
            <Link to={`/schools/${school.slug}`}>
              <Button variant="outline" className="h-auto w-full flex-col gap-1.5 py-3">
                <Eye className="h-5 w-5 text-muted-foreground" />
                <span className="text-xs">School Profile</span>
              </Button>
            </Link>
          ) : (
            <Button variant="outline" className="h-auto flex-col gap-1.5 py-3" disabled>
              <School className="h-5 w-5 text-muted-foreground" />
              <span className="text-xs">School</span>
            </Button>
          )}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
            <TabsTrigger value="classes" className="text-xs">Classes</TabsTrigger>
            <TabsTrigger value="resources" className="text-xs">Resources</TabsTrigger>
            <TabsTrigger value="live" className="text-xs">Live</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4 space-y-4">
            <Button asChild className="w-full">
              <Link to="/library?upload=1">
                <Upload className="mr-2 h-4 w-4" />
                Upload Resource
              </Link>
            </Button>

            <div className="grid grid-cols-2 gap-3">

              <Card>
                <CardContent className="pb-3 pt-4 text-center">
                  <GraduationCap className="mx-auto mb-1 h-6 w-6 text-primary" />
                  <p className="text-2xl font-bold text-foreground">{assignedClassOptions.length}</p>
                  <p className="text-xs text-muted-foreground">Classes</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pb-3 pt-4 text-center">
                  <BookOpen className="mx-auto mb-1 h-6 w-6 text-primary" />
                  <p className="text-2xl font-bold text-foreground">{teacherSubjects.length}</p>
                  <p className="text-xs text-muted-foreground">Subjects</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pb-3 pt-4 text-center">
                  <Users className="mx-auto mb-1 h-6 w-6 text-primary" />
                  <p className="text-2xl font-bold text-foreground">{learners.length}</p>
                  <p className="text-xs text-muted-foreground">Learners</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pb-3 pt-4 text-center">
                  <FileUp className="mx-auto mb-1 h-6 w-6 text-primary" />
                  <p className="text-2xl font-bold text-foreground">{resources.length}</p>
                  <p className="text-xs text-muted-foreground">Resources</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">School Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <KeyRound className="h-4 w-4" />
                  <span className="font-mono">{school.school_code || 'N/A'}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  <span>{school.district || 'N/A'}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <BookOpen className="h-4 w-4" />
                  <span>{school.curriculum || 'N/A'}</span>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="classes" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant={selectedClass === '' ? 'default' : 'outline'} className="cursor-pointer" onClick={() => setSelectedClass('')}>
                All
              </Badge>
              {assignedClassOptions.map((classOption) => (
                <Badge
                  key={classOption.id}
                  variant={selectedClass === classOption.id ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => setSelectedClass(classOption.id)}
                >
                  {classOption.name}
                </Badge>
              ))}
            </div>

            {assignedClassOptions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  <GraduationCap className="mx-auto mb-2 h-10 w-10 opacity-50" />
                  <p>No classes assigned yet.</p>
                  <p className="mt-1 text-xs">Contact your school administrator.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-muted-foreground">
                  {selectedClassName ? `${selectedClassName} — ` : ''}
                  {filteredLearners.length} learner{filteredLearners.length !== 1 ? 's' : ''}
                </h3>
                {filteredLearners.length > 0 ? (
                  <div className="space-y-1.5">
                    {filteredLearners.map((learner) => (
                      <Card key={learner.id} className="p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-foreground">{learner.full_name}</p>
                            <p className="text-xs text-muted-foreground">{learner.learner_uid} • {learner.class_name}</p>
                          </div>
                          <Badge variant={learner.status === 'active' ? 'secondary' : 'destructive'} className="text-xs">
                            {learner.status || 'active'}
                          </Badge>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No learners found in this class.</p>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="resources" className="mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">School Resources</h3>
              <Button size="sm" variant="outline" onClick={() => setUploadOpen(true)} disabled={!canUseTeacherActions}>
                <Plus className="mr-1 h-4 w-4" /> Upload
              </Button>
            </div>
            {resources.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  <FileUp className="mx-auto mb-2 h-10 w-10 opacity-50" />
                  <p>No resources uploaded yet.</p>
                  <p className="mt-1 text-xs">Upload notes, homework, or exams for your students.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {resources.map((resource) => (
                  <Card key={resource.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{resource.title}</p>
                        <p className="text-xs text-muted-foreground">{resource.subject} • {resource.class_name}</p>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-xs">{resource.resource_type}</Badge>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <h3 className="text-sm font-medium text-muted-foreground">My Personal Resources</h3>
              <Link to="/studio/resources" className="text-xs text-primary hover:underline">Open in Studio</Link>
            </div>
            {personalResources.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-center text-muted-foreground">
                  <p className="text-sm">You have not uploaded any personal resources yet.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {personalResources.map((resource) => (
                  <Card key={resource.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{resource.title}</p>
                        <p className="text-xs text-muted-foreground">{resource.subject || '—'} • {resource.class_name || '—'}</p>
                      </div>
                      <Badge variant="secondary" className="shrink-0 text-xs">{resource.resource_type}</Badge>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>


          <TabsContent value="live" className="mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">Live Sessions</h3>
              <Button size="sm" variant="outline" onClick={() => setGoLiveOpen(true)} disabled={!canUseTeacherActions}>
                <Radio className="mr-1 h-4 w-4" /> Go Live
              </Button>
            </div>
            {liveSessions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  <Video className="mx-auto mb-2 h-10 w-10 opacity-50" />
                  <p>No live sessions yet.</p>
                  <p className="mt-1 text-xs">Start a live class for your students.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {liveSessions.map((session) => (
                  <Card key={session.id} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{session.title}</p>
                        <p className="text-xs text-muted-foreground">{session.subject} • {session.class_level}</p>
                      </div>
                      {session.is_active ? (
                        <Link to={`/host-live/${session.id}`}>
                          <Badge className="cursor-pointer bg-destructive text-destructive-foreground text-xs">LIVE</Badge>
                        </Link>
                      ) : (
                        <Badge variant="outline" className="text-xs">Ended</Badge>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <Navigation />
    </div>
  );
};

export default TeacherSchoolDashboard;
