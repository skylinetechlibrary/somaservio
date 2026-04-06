import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, BookOpen, ClipboardList, FileUp, GraduationCap, KeyRound,
  MapPin, Radio, School, Upload, UserRound, Users, Video, Plus, Eye, Calendar
} from "lucide-react";
import Navigation from "@/components/Navigation";
import { UserMenu } from "@/components/UserMenu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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
    class_names?: string[];
    user_id?: string | null;
  };
};

const TeacherSchoolDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [context, setContext] = useState<TeacherSessionContext | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [learners, setLearners] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [liveSessions, setLiveSessions] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [goLiveOpen, setGoLiveOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);

  // Upload form state
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadSubject, setUploadSubject] = useState("");
  const [uploadClass, setUploadClass] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Go live form state
  const [liveTitle, setLiveTitle] = useState("");
  const [liveSubject, setLiveSubject] = useState("");
  const [liveClass, setLiveClass] = useState("");

  // Assignment form state
  const [assignTitle, setAssignTitle] = useState("");
  const [assignSubject, setAssignSubject] = useState("");
  const [assignClass, setAssignClass] = useState("");
  const [assignDescription, setAssignDescription] = useState("");
  const [assignDueDate, setAssignDueDate] = useState("");

  useEffect(() => {
    const loadContext = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate('/school-access', { replace: true });
          return;
        }

        const storedContext = localStorage.getItem('teacher_session_context');
        if (!storedContext) {
          toast.error('Please sign in again to load your school dashboard.');
          navigate('/school-access', { replace: true });
          return;
        }

        const parsedContext = JSON.parse(storedContext) as TeacherSessionContext;
        if (!parsedContext?.school?.id || !parsedContext?.teacher?.school_id ||
          parsedContext.teacher.school_id !== parsedContext.school.id) {
          localStorage.removeItem('teacher_session_context');
          localStorage.removeItem('teacher_active_school');
          toast.error('This teacher is not assigned to a school. Contact your administrator.');
          navigate('/school-access', { replace: true });
          return;
        }

        setContext(parsedContext);
      } catch (error) {
        console.error('Failed to load teacher school context:', error);
        localStorage.removeItem('teacher_session_context');
        localStorage.removeItem('teacher_active_school');
        toast.error('Unable to load your school dashboard. Please sign in again.');
        navigate('/school-access', { replace: true });
      } finally {
        setLoading(false);
      }
    };
    void loadContext();
  }, [navigate]);

  // Load data when context is ready
  useEffect(() => {
    if (!context) return;
    loadLearners();
    loadResources();
    loadLiveSessions();
  }, [context]);

  const loadLearners = async () => {
    if (!context) return;
    const { data } = await supabase
      .from('school_learners')
      .select('*')
      .eq('school_id', context.school.id)
      .order('full_name');
    setLearners(data || []);
  };

  const loadResources = async () => {
    if (!context) return;
    const { data } = await supabase
      .from('resources')
      .select('*')
      .eq('school_id', context.school.id)
      .order('created_at', { ascending: false })
      .limit(50);
    setResources(data || []);
  };

  const loadLiveSessions = async () => {
    if (!context) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from('live_sessions')
      .select('*')
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);
    setLiveSessions(data || []);
  };

  const handleUploadResource = async () => {
    if (!context || !uploadFile || !uploadTitle || !uploadSubject || !uploadClass) {
      toast.error('Please fill in all fields and select a file');
      return;
    }
    setUploadLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const fileExt = uploadFile.name.split('.').pop();
      const filePath = `${context.school.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('school-resources')
        .upload(filePath, uploadFile);
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('school-resources')
        .getPublicUrl(filePath);

      const { error: insertError } = await supabase.from('resources').insert({
        title: uploadTitle,
        subject: uploadSubject,
        class: uploadClass,
        description: uploadDescription,
        file_url: urlData.publicUrl,
        file_path: filePath,
        uploaded_by_user_id: user.id,
        school_id: context.school.id,
        resource_type: fileExt === 'pdf' ? 'notes' : 'document',
        education_level: context.school.category || 'primary',
      });
      if (insertError) throw insertError;

      toast.success('Resource uploaded successfully!');
      setUploadOpen(false);
      setUploadTitle('');
      setUploadSubject('');
      setUploadClass('');
      setUploadDescription('');
      setUploadFile(null);
      loadResources();
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploadLoading(false);
    }
  };

  const handleGoLive = async () => {
    if (!context || !liveTitle || !liveSubject || !liveClass) {
      toast.error('Please fill in all fields');
      return;
    }
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const roomName = `${context.school.school_code}-${Date.now()}`;
      const { data, error } = await supabase.from('live_sessions').insert({
        title: liveTitle,
        subject: liveSubject,
        class_level: liveClass,
        teacher_id: user.id,
        room_name: roomName,
        school_id: context.school.id,
        restricted_to_school: true,
        is_active: true,
        started_at: new Date().toISOString(),
      }).select().single();

      if (error) throw error;
      toast.success('Live session started!');
      setGoLiveOpen(false);
      navigate(`/host-live/${data.id}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to start live session');
    }
  };

  const handleCreateAssignment = async () => {
    if (!context || !assignTitle || !assignSubject || !assignClass) {
      toast.error('Please fill in all required fields');
      return;
    }
    // For now, create as a resource of type "assignment"
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase.from('resources').insert({
        title: `📝 ${assignTitle}`,
        subject: assignSubject,
        class: assignClass,
        description: assignDescription + (assignDueDate ? `\n\nDue: ${assignDueDate}` : ''),
        uploaded_by_user_id: user.id,
        school_id: context.school.id,
        resource_type: 'notes',
        education_level: context.school.category || 'primary',
      });
      if (error) throw error;

      toast.success('Assignment created!');
      setAssignmentOpen(false);
      setAssignTitle('');
      setAssignSubject('');
      setAssignClass('');
      setAssignDescription('');
      setAssignDueDate('');
      loadResources();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create assignment');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <Skeleton className="h-6 w-40" />
            <UserMenu />
          </div>
        </header>
        <div className="container mx-auto px-4 py-6 space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <Navigation />
      </div>
    );
  }

  if (!context) return null;

  const { school, teacher } = context;
  const subjects = teacher.subjects?.filter(Boolean) || [];
  const classes = teacher.class_names?.filter(Boolean) || [];
  const filteredLearners = selectedClass
    ? learners.filter(l => l.class_name === selectedClass)
    : learners;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate('/')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-base font-bold truncate">Teacher Dashboard</h1>
              <p className="text-xs text-muted-foreground truncate">{school.name}</p>
            </div>
          </div>
          <UserMenu />
        </div>
      </header>

      <main className="container mx-auto px-4 py-4 space-y-4">
        {/* Teacher Info Card */}
        <Card className="border-primary/20">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 rounded-full p-2.5 shrink-0">
                <UserRound className="h-6 w-6 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-semibold text-foreground">{teacher.full_name}</h2>
                  <Badge variant="secondary" className="text-xs">Teacher</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{teacher.teacher_uid}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {subjects.map(s => (
                    <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="h-auto py-3 flex-col gap-1.5">
                <Upload className="h-5 w-5 text-primary" />
                <span className="text-xs">Upload Resource</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Upload Resource</DialogTitle>
                <DialogDescription>Upload notes, homework, or exams for your classes</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 mt-2">
                <div>
                  <Label>Title</Label>
                  <Input value={uploadTitle} onChange={e => setUploadTitle(e.target.value)} placeholder="e.g. Chapter 5 Notes" />
                </div>
                <div>
                  <Label>Class</Label>
                  <Select value={uploadClass} onValueChange={setUploadClass}>
                    <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                    <SelectContent>
                      {classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Select value={uploadSubject} onValueChange={setUploadSubject}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>
                      {subjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Description (optional)</Label>
                  <Textarea value={uploadDescription} onChange={e => setUploadDescription(e.target.value)} placeholder="Brief description" rows={2} />
                </div>
                <div>
                  <Label>File</Label>
                  <Input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.png" onChange={e => setUploadFile(e.target.files?.[0] || null)} />
                </div>
                <Button onClick={handleUploadResource} disabled={uploadLoading} className="w-full">
                  {uploadLoading ? 'Uploading...' : 'Upload'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={goLiveOpen} onOpenChange={setGoLiveOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="h-auto py-3 flex-col gap-1.5">
                <Video className="h-5 w-5 text-destructive" />
                <span className="text-xs">Go Live</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Start Live Class</DialogTitle>
                <DialogDescription>Stream a live class to your students</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 mt-2">
                <div>
                  <Label>Session Title</Label>
                  <Input value={liveTitle} onChange={e => setLiveTitle(e.target.value)} placeholder="e.g. Math Revision" />
                </div>
                <div>
                  <Label>Class</Label>
                  <Select value={liveClass} onValueChange={setLiveClass}>
                    <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                    <SelectContent>
                      {classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Select value={liveSubject} onValueChange={setLiveSubject}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>
                      {subjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleGoLive} className="w-full bg-destructive hover:bg-destructive/90">
                  <Radio className="h-4 w-4 mr-2" /> Start Live
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={assignmentOpen} onOpenChange={setAssignmentOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="h-auto py-3 flex-col gap-1.5">
                <ClipboardList className="h-5 w-5 text-accent-foreground" />
                <span className="text-xs">Assignment</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Assignment</DialogTitle>
                <DialogDescription>Set homework or tasks for your class</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 mt-2">
                <div>
                  <Label>Title</Label>
                  <Input value={assignTitle} onChange={e => setAssignTitle(e.target.value)} placeholder="e.g. Math Homework Week 5" />
                </div>
                <div>
                  <Label>Class</Label>
                  <Select value={assignClass} onValueChange={setAssignClass}>
                    <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                    <SelectContent>
                      {classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Select value={assignSubject} onValueChange={setAssignSubject}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>
                      {subjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Instructions</Label>
                  <Textarea value={assignDescription} onChange={e => setAssignDescription(e.target.value)} placeholder="Describe the assignment..." rows={3} />
                </div>
                <div>
                  <Label>Due Date (optional)</Label>
                  <Input type="date" value={assignDueDate} onChange={e => setAssignDueDate(e.target.value)} />
                </div>
                <Button onClick={handleCreateAssignment} className="w-full">Create Assignment</Button>
              </div>
            </DialogContent>
          </Dialog>

          {school.slug ? (
            <Link to={`/schools/${school.slug}`}>
              <Button variant="outline" className="h-auto py-3 flex-col gap-1.5 w-full">
                <Eye className="h-5 w-5 text-muted-foreground" />
                <span className="text-xs">School Profile</span>
              </Button>
            </Link>
          ) : (
            <Button variant="outline" className="h-auto py-3 flex-col gap-1.5" disabled>
              <School className="h-5 w-5 text-muted-foreground" />
              <span className="text-xs">School</span>
            </Button>
          )}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
            <TabsTrigger value="classes" className="text-xs">Classes</TabsTrigger>
            <TabsTrigger value="resources" className="text-xs">Resources</TabsTrigger>
            <TabsTrigger value="live" className="text-xs">Live</TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <Card>
                <CardContent className="pt-4 pb-3 text-center">
                  <GraduationCap className="h-6 w-6 mx-auto text-primary mb-1" />
                  <p className="text-2xl font-bold text-foreground">{classes.length}</p>
                  <p className="text-xs text-muted-foreground">Classes</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-3 text-center">
                  <BookOpen className="h-6 w-6 mx-auto text-primary mb-1" />
                  <p className="text-2xl font-bold text-foreground">{subjects.length}</p>
                  <p className="text-xs text-muted-foreground">Subjects</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-3 text-center">
                  <Users className="h-6 w-6 mx-auto text-primary mb-1" />
                  <p className="text-2xl font-bold text-foreground">{learners.length}</p>
                  <p className="text-xs text-muted-foreground">Learners</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-3 text-center">
                  <FileUp className="h-6 w-6 mx-auto text-primary mb-1" />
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

          {/* Classes */}
          <TabsContent value="classes" className="space-y-4 mt-4">
            <div className="flex gap-2 flex-wrap">
              <Badge
                variant={selectedClass === "" ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedClass("")}
              >All</Badge>
              {classes.map(c => (
                <Badge
                  key={c}
                  variant={selectedClass === c ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setSelectedClass(c)}
                >{c}</Badge>
              ))}
            </div>

            {classes.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  <GraduationCap className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>No classes assigned yet.</p>
                  <p className="text-xs mt-1">Contact your school administrator.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-muted-foreground">
                  {selectedClass ? `${selectedClass} — ` : ''}
                  {filteredLearners.length} learner{filteredLearners.length !== 1 ? 's' : ''}
                </h3>
                {filteredLearners.length > 0 ? (
                  <div className="space-y-1.5">
                    {filteredLearners.map(l => (
                      <Card key={l.id} className="p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-foreground">{l.full_name}</p>
                            <p className="text-xs text-muted-foreground">{l.learner_uid} • {l.class_name}</p>
                          </div>
                          <Badge variant={l.status === 'active' ? 'secondary' : 'destructive'} className="text-xs">
                            {l.status || 'active'}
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

          {/* Resources */}
          <TabsContent value="resources" className="space-y-4 mt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">School Resources</h3>
              <Button size="sm" variant="outline" onClick={() => setUploadOpen(true)}>
                <Plus className="h-4 w-4 mr-1" /> Upload
              </Button>
            </div>
            {resources.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  <FileUp className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>No resources uploaded yet.</p>
                  <p className="text-xs mt-1">Upload notes, homework, or exams for your students.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {resources.map(r => (
                  <Card key={r.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{r.title}</p>
                        <p className="text-xs text-muted-foreground">{r.subject} • {r.class}</p>
                      </div>
                      <Badge variant="outline" className="text-xs shrink-0">{r.resource_type}</Badge>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Live */}
          <TabsContent value="live" className="space-y-4 mt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">Live Sessions</h3>
              <Button size="sm" variant="outline" onClick={() => setGoLiveOpen(true)}>
                <Radio className="h-4 w-4 mr-1" /> Go Live
              </Button>
            </div>
            {liveSessions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  <Video className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>No live sessions yet.</p>
                  <p className="text-xs mt-1">Start a live class for your students.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {liveSessions.map(s => (
                  <Card key={s.id} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{s.title}</p>
                        <p className="text-xs text-muted-foreground">{s.subject} • {s.class_level}</p>
                      </div>
                      {s.is_active ? (
                        <Link to={`/host-live/${s.id}`}>
                          <Badge className="bg-destructive text-destructive-foreground text-xs cursor-pointer">LIVE</Badge>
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
