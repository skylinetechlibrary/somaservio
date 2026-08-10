import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  GraduationCap, BookOpen, Video, FileText, LogOut, School,
  Clock, Download, ClipboardCheck, PlayCircle, CheckCircle2
} from "lucide-react";
import Navigation from "@/components/Navigation";

interface LearnerInfo {
  id: string;
  full_name: string;
  class_name: string | null;
  class_id: string | null;
  school_id: string;
  learner_uid: string;
}

interface SchoolInfo {
  id: string;
  name: string;
  school_code: string;
  logo_url: string | null;
}

interface SchoolResource {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_name: string | null;
  resource_type: string;
  file_path: string | null;
  is_free: boolean;
  created_at: string;
}

interface Question {
  question: string;
  options: string[];
  correct_answer: number;
  marks: number;
}

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_name: string | null;
  quiz_type: string;
  questions: Question[];
  time_limit_minutes: number;
  total_marks: number;
}

interface LiveSession {
  id: string;
  title: string;
  subject: string;
  class_level: string;
  is_active: boolean;
  teacher_id: string;
}

const LearnerPortal = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedSchoolId = searchParams.get("school_id");
  const [learner, setLearner] = useState<LearnerInfo | null>(null);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [resources, setResources] = useState<SchoolResource[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [loading, setLoading] = useState(true);

  // Quiz taking state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [quizResult, setQuizResult] = useState<{ score: number; total: number; percentage: number } | null>(null);
  const [completedQuizIds, setCompletedQuizIds] = useState<Set<string>>(new Set());

  useEffect(() => { loadPortalData(); }, []);

  // Timer
  useEffect(() => {
    if (!activeQuiz || timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) { clearInterval(timer); submitQuiz(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, timeLeft]);

  const loadPortalData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate("/learner-login"); return; }

    // Membership is resolved server-side: the row must belong to this auth user
    // AND (when opening a specific school) to that school.
    let learnerQuery = supabase
      .from("school_learners")
      .select("id, full_name, class_name, class_id, school_id, learner_uid")
      .eq("auth_user_id", user.id)
      .eq("status", "active");

    if (requestedSchoolId) learnerQuery = learnerQuery.eq("school_id", requestedSchoolId);

    const { data: learnerData } = await learnerQuery.limit(1).maybeSingle();

    if (!learnerData) {
      toast.error(requestedSchoolId ? "You are not an active learner at this school" : "No active learner account found");
      navigate(requestedSchoolId ? "/my-schools" : "/");
      return;
    }
    setLearner(learnerData as LearnerInfo);


    const [schoolRes, resourcesRes, liveRes, quizzesRes, attemptsRes] = await Promise.all([
      supabase.from("schools").select("id, name, school_code, logo_url").eq("id", learnerData.school_id).single(),
      supabase.from("school_resources").select("id, title, description, subject, class_name, resource_type, file_path, is_free, created_at")
        .eq("school_id", learnerData.school_id).order("created_at", { ascending: false }).limit(50),
      supabase.from("live_sessions").select("id, title, subject, class_level, is_active, teacher_id")
        .eq("school_id", learnerData.school_id).eq("is_active", true),
      supabase.from("school_quizzes").select("id, title, description, subject, class_name, quiz_type, questions, time_limit_minutes, total_marks")
        .eq("school_id", learnerData.school_id).eq("is_active", true),
      supabase.from("school_quiz_attempts").select("quiz_id").eq("learner_id", learnerData.id),
    ]);

    if (schoolRes.data) setSchool(schoolRes.data as SchoolInfo);
    if (resourcesRes.data) setResources(resourcesRes.data as SchoolResource[]);
    if (liveRes.data) setLiveSessions(liveRes.data as LiveSession[]);
    if (quizzesRes.data) setQuizzes(quizzesRes.data as unknown as Quiz[]);
    if (attemptsRes.data) setCompletedQuizIds(new Set(attemptsRes.data.map((a: any) => a.quiz_id)));

    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/learner-login");
  };

  const startQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setAnswers(new Array(quiz.questions.length).fill(-1));
    setTimeLeft(quiz.time_limit_minutes * 60);
    setQuizResult(null);
  };

  const submitQuiz = useCallback(async () => {
    if (!activeQuiz || !learner) return;
    let score = 0;
    activeQuiz.questions.forEach((q, i) => {
      if (answers[i] === q.correct_answer) score += q.marks;
    });
    const percentage = activeQuiz.total_marks > 0 ? Math.round((score / activeQuiz.total_marks) * 100) : 0;

    await supabase.from("school_quiz_attempts").insert({
      quiz_id: activeQuiz.id,
      learner_id: learner.id,
      answers: answers as any,
      score,
      total_marks: activeQuiz.total_marks,
      percentage,
      completed_at: new Date().toISOString(),
      time_spent_seconds: (activeQuiz.time_limit_minutes * 60) - timeLeft,
    });

    setQuizResult({ score, total: activeQuiz.total_marks, percentage });
    setCompletedQuizIds(prev => new Set(prev).add(activeQuiz.id));
  }, [activeQuiz, answers, learner, timeLeft]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const resourceTypeIcon = (type: string) => {
    const map: Record<string, string> = { homework: "📝", notes: "📒", exam: "📋", quiz: "❓", holiday_package: "📦" };
    return map[type] || "📄";
  };

  const openFile = async (path: string) => {
    const { getR2Url } = await import('@/lib/r2');
    const url = await getR2Url('school-resources', path);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };


  const assignments = resources.filter(r => ['homework', 'holiday_package'].includes(r.resource_type));
  const notes = resources.filter(r => !['homework', 'holiday_package'].includes(r.resource_type));

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-3">
          <GraduationCap className="h-10 w-10 mx-auto text-primary animate-pulse" />
          <p className="text-muted-foreground">Loading your portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="bg-card border-b border-border p-4 shadow-sm sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {school?.logo_url ? (
              <img src={school.logo_url} alt={school.name} className="h-8 w-8 rounded-full object-cover" />
            ) : (
              <School className="h-6 w-6 text-primary shrink-0" />
            )}
            <div className="min-w-0">
              <h1 className="font-bold text-foreground text-sm truncate">{school?.name || "My School"}</h1>
              <p className="text-xs text-muted-foreground truncate">{learner?.full_name} • {learner?.class_name || "No class"}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => school?.id && navigate(`/schools/${school.id}`)}
            title="Go to school home"
            disabled={!school?.id}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-4 gap-2 mb-4">
          <Card>
            <CardContent className="p-2 text-center">
              <BookOpen className="h-4 w-4 mx-auto text-primary mb-1" />
              <p className="text-sm font-bold">{notes.length}</p>
              <p className="text-[9px] text-muted-foreground">Resources</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-2 text-center">
              <Video className="h-4 w-4 mx-auto text-green-500 mb-1" />
              <p className="text-sm font-bold">{liveSessions.length}</p>
              <p className="text-[9px] text-muted-foreground">Live Now</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-2 text-center">
              <FileText className="h-4 w-4 mx-auto text-amber-500 mb-1" />
              <p className="text-sm font-bold">{assignments.length}</p>
              <p className="text-[9px] text-muted-foreground">Tasks</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-2 text-center">
              <ClipboardCheck className="h-4 w-4 mx-auto text-purple-500 mb-1" />
              <p className="text-sm font-bold">{quizzes.length}</p>
              <p className="text-[9px] text-muted-foreground">Exams</p>
            </CardContent>
          </Card>
        </div>

        {/* Live Classes Alert */}
        {liveSessions.length > 0 && (
          <Card className="mb-4 border-green-500/30 bg-green-500/5">
            <CardContent className="p-3">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-sm font-medium text-green-600 dark:text-green-400">Live Classes</span>
              </div>
              <div className="space-y-2">
                {liveSessions.map(session => (
                  <div key={session.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{session.title}</p>
                      <p className="text-xs text-muted-foreground">{session.subject} • {session.class_level}</p>
                    </div>
                    <Button size="sm" variant="default" onClick={() => navigate(`/join-live/${session.id}`)}>Join</Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="resources">
          <TabsList className="w-full grid grid-cols-5">
            <TabsTrigger value="resources" className="text-[10px] px-1">Resources</TabsTrigger>
            <TabsTrigger value="assignments" className="text-[10px] px-1">Tasks</TabsTrigger>
            <TabsTrigger value="exams" className="text-[10px] px-1">Exams</TabsTrigger>
            <TabsTrigger value="classes" className="text-[10px] px-1">Live</TabsTrigger>
            <TabsTrigger value="info" className="text-[10px] px-1">My Info</TabsTrigger>
          </TabsList>

          <TabsContent value="resources" className="mt-3 space-y-2">
            {notes.length === 0 ? (
              <Card><CardContent className="py-8 text-center">
                <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground text-sm">No resources available yet</p>
              </CardContent></Card>
            ) : notes.map(res => (
              <Card key={res.id}>
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <span className="text-xl">{resourceTypeIcon(res.resource_type)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{res.title}</p>
                        {!res.is_free && <Badge variant="secondary" className="text-[10px]">Paid</Badge>}
                      </div>
                      {res.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{res.description}</p>}
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                        {res.subject && <span>{res.subject}</span>}
                        {res.class_name && <span>• {res.class_name}</span>}
                      </div>
                    </div>
                    {res.file_path && res.is_free && (
                      <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => openFile(res.file_path)}>
                        <Download className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="assignments" className="mt-3 space-y-2">
            {assignments.length === 0 ? (
              <Card><CardContent className="py-8 text-center">
                <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground text-sm">No assignments yet</p>
              </CardContent></Card>
            ) : assignments.map(res => (
              <Card key={res.id}>
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <span className="text-xl">{resourceTypeIcon(res.resource_type)}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{res.title}</p>
                      {res.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{res.description}</p>}
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                        {res.subject && <span>{res.subject}</span>}
                        <span>• {res.resource_type.replace('_', ' ')}</span>
                      </div>
                    </div>
                    {res.file_path && res.is_free && (
                      <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => openFile(res.file_path)}>
                        <Download className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="exams" className="mt-3 space-y-2">
            {quizzes.length === 0 ? (
              <Card><CardContent className="py-8 text-center">
                <ClipboardCheck className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground text-sm">No exams or quizzes available</p>
              </CardContent></Card>
            ) : quizzes.map(quiz => (
              <Card key={quiz.id}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{quiz.title}</p>
                        <Badge variant={quiz.quiz_type === 'exam' ? 'default' : 'secondary'} className="text-[10px]">
                          {quiz.quiz_type}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                        {quiz.subject && <span>{quiz.subject}</span>}
                        <span>• {quiz.questions.length} questions</span>
                        <span>• {quiz.time_limit_minutes}min</span>
                      </div>
                    </div>
                    {completedQuizIds.has(quiz.id) ? (
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <CheckCircle2 className="h-3 w-3" />Done
                      </Badge>
                    ) : (
                      <Button size="sm" onClick={() => startQuiz(quiz)}>
                        <PlayCircle className="h-3 w-3 mr-1" />Start
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="classes" className="mt-3 space-y-2">
            {liveSessions.length === 0 ? (
              <Card><CardContent className="py-8 text-center">
                <Video className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground text-sm">No live classes right now</p>
              </CardContent></Card>
            ) : liveSessions.map(session => (
              <Card key={session.id} className="border-green-500/20">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                        <p className="text-sm font-medium">{session.title}</p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{session.subject} • {session.class_level}</p>
                    </div>
                    <Button size="sm" onClick={() => navigate(`/join-live/${session.id}`)}>Join Now</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="info" className="mt-3">
            <Card>
              <CardHeader><CardTitle className="text-base">My Information</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Full Name</p>
                    <p className="font-medium">{learner?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Learner ID</p>
                    <p className="font-mono font-medium text-xs">{learner?.learner_uid}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Class</p>
                    <p className="font-medium">{learner?.class_name || "Not assigned"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">School</p>
                    <p className="font-medium">{school?.name}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Quiz Taking Dialog */}
      <Dialog open={!!activeQuiz} onOpenChange={() => { if (quizResult) { setActiveQuiz(null); setQuizResult(null); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{activeQuiz?.title}</span>
              {!quizResult && (
                <Badge variant={timeLeft < 60 ? "destructive" : "outline"} className="font-mono">
                  <Clock className="h-3 w-3 mr-1" />{formatTime(timeLeft)}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {quizResult ? (
            <div className="text-center space-y-4 py-4">
              <CheckCircle2 className="h-16 w-16 mx-auto text-green-500" />
              <h3 className="text-2xl font-bold">{quizResult.score}/{quizResult.total}</h3>
              <Progress value={quizResult.percentage} className="h-3" />
              <p className="text-lg font-medium">{quizResult.percentage}%</p>
              <p className="text-muted-foreground text-sm">
                {quizResult.percentage >= 50 ? "Well done! 🎉" : "Keep practicing! 💪"}
              </p>
              <Button onClick={() => { setActiveQuiz(null); setQuizResult(null); }}>Close</Button>
            </div>
          ) : (
            <div className="space-y-4">
              {activeQuiz?.questions.map((q, qi) => (
                <Card key={qi}>
                  <CardContent className="pt-4 pb-3 space-y-2">
                    <p className="text-sm font-medium">
                      <span className="text-muted-foreground mr-1">Q{qi + 1}.</span>
                      {q.question}
                      <span className="text-xs text-muted-foreground ml-1">({q.marks} marks)</span>
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, oi) => (
                        <label
                          key={oi}
                          className={`flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors text-sm ${
                            answers[qi] === oi ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${qi}`}
                            checked={answers[qi] === oi}
                            onChange={() => {
                              const newAnswers = [...answers];
                              newAnswers[qi] = oi;
                              setAnswers(newAnswers);
                            }}
                            className="accent-primary"
                          />
                          <span>{String.fromCharCode(65 + oi)}. {opt}</span>
                        </label>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
              <Button onClick={submitQuiz} className="w-full">
                Submit ({answers.filter(a => a >= 0).length}/{activeQuiz?.questions.length || 0} answered)
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Navigation />
    </div>
  );
};

export default LearnerPortal;
