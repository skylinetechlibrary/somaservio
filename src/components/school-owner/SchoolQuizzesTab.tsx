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
import { Plus, Trash2, FileQuestion, Eye, EyeOff, ClipboardCheck, Users, Brain } from 'lucide-react';
import { AIExamGenerator } from '@/components/school-owner/AIExamGenerator';
import { supabase } from '@/integrations/supabase/client';
import SyllabusSelector from '@/components/library/SyllabusSelector';
import { EDUCATION_LEVELS, CLASS_LEVELS_BY_EDUCATION } from '@/lib/constants';
import { toast } from 'sonner';

interface SchoolClass { id: string; name: string; }

interface Question {
  question: string;
  options: string[];
  correct_answer: number; // index of correct option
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
  is_active: boolean;
  is_public: boolean;
  total_marks: number;
  attempt_count: number;
  created_at: string;
}

interface Props { schoolId: string; }

export const SchoolQuizzesTab = ({ schoolId }: Props) => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [showResults, setShowResults] = useState<string | null>(null);
  const [results, setResults] = useState<any[]>([]);
  const [form, setForm] = useState({
    title: '', description: '', subject: '', class_id: '', class_name: '', class_level: '',
    quiz_type: 'quiz' as 'quiz' | 'exam', time_limit_minutes: 30,
    is_public: false, questions: [] as Question[],
    subject_id: '', term: '', theme: '', theme_id: '', topic: '', topic_id: '',
  });

  useEffect(() => { fetchData(); }, [schoolId]);

  const fetchData = async () => {
    setLoading(true);
    const [qRes, cRes] = await Promise.all([
      supabase.from('school_quizzes').select('*').eq('school_id', schoolId).order('created_at', { ascending: false }),
      supabase.from('school_classes').select('id, name').eq('school_id', schoolId).order('name'),
    ]);
    setQuizzes((qRes.data as unknown as Quiz[]) || []);
    setClasses((cRes.data as SchoolClass[]) || []);
    setLoading(false);
  };

  const addQuestion = () => {
    setForm(p => ({
      ...p,
      questions: [...p.questions, { question: '', options: ['', '', '', ''], correct_answer: 0, marks: 1 }],
    }));
  };

  const updateQuestion = (idx: number, field: string, value: any) => {
    setForm(p => {
      const qs = [...p.questions];
      (qs[idx] as any)[field] = value;
      return { ...p, questions: qs };
    });
  };

  const updateOption = (qIdx: number, oIdx: number, value: string) => {
    setForm(p => {
      const qs = [...p.questions];
      qs[qIdx].options[oIdx] = value;
      return { ...p, questions: qs };
    });
  };

  const removeQuestion = (idx: number) => {
    setForm(p => ({ ...p, questions: p.questions.filter((_, i) => i !== idx) }));
  };

  const saveQuiz = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    if (form.questions.length === 0) { toast.error('Add at least one question'); return; }

    const totalMarks = form.questions.reduce((sum, q) => sum + q.marks, 0);
    const selectedClass = classes.find(c => c.id === form.class_id);

    const { error } = await supabase.from('school_quizzes').insert({
      school_id: schoolId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      subject: form.subject.trim() || null,
      class_id: form.class_id || null,
      class_name: selectedClass?.name || null,
      class_level: form.class_level || null,
      subject_id: form.subject_id || null,
      term: form.term || null,
      theme: form.theme || null,
      theme_id: form.theme_id || null,
      topic: form.topic || null,
      topic_id: form.topic_id || null,
      quiz_type: form.quiz_type,
      questions: form.questions as any,
      time_limit_minutes: form.time_limit_minutes,
      is_public: form.is_public,
      is_active: true,
      total_marks: totalMarks,
    });

    if (error) { toast.error('Failed to save'); return; }
    toast.success(`${form.quiz_type === 'exam' ? 'Exam' : 'Quiz'} created`);
    setForm({ title: '', description: '', subject: '', class_id: '', class_name: '', class_level: '', quiz_type: 'quiz', time_limit_minutes: 30, is_public: false, questions: [], subject_id: '', term: '', theme: '', theme_id: '', topic: '', topic_id: '' });
    setShowBuilder(false);
    fetchData();
  };

  const toggleActive = async (id: string, current: boolean) => {
    await supabase.from('school_quizzes').update({ is_active: !current }).eq('id', id);
    fetchData();
  };

  const deleteQuiz = async (id: string) => {
    await supabase.from('school_quizzes').delete().eq('id', id);
    toast.success('Deleted');
    fetchData();
  };

  const viewResults = async (quizId: string) => {
    const { data } = await supabase
      .from('school_quiz_attempts')
      .select('*, school_learners!inner(full_name, learner_uid)')
      .eq('quiz_id', quizId)
      .order('percentage', { ascending: false });
    setResults(data || []);
    setShowResults(quizId);
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Exams & Quizzes ({quizzes.length})</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowAIGenerator(!showAIGenerator)}>
            <Brain className="h-4 w-4 mr-1" />AI Generate
          </Button>
          <Dialog open={showBuilder} onOpenChange={setShowBuilder}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" />Create</Button>
            </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Create Quiz / Exam</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Title *</Label>
                  <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Math End of Term" />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select value={form.quiz_type} onValueChange={v => setForm(p => ({ ...p, quiz_type: v as 'quiz' | 'exam' }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="quiz">Quiz</SelectItem>
                      <SelectItem value="exam">Exam</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Education Level</Label>
                  <Select value={form.class_level ? EDUCATION_LEVELS.find(l => {
                    const cls = CLASS_LEVELS_BY_EDUCATION[l.id as keyof typeof CLASS_LEVELS_BY_EDUCATION] || [];
                    return cls.some((c: any) => c.id === form.class_level);
                  })?.id || '' : ''} onValueChange={v => {
                    setForm(p => ({ ...p, class_level: '', subject: '', subject_id: '', term: '', theme: '', theme_id: '', topic: '', topic_id: '' }));
                  }}>
                    <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
                    <SelectContent>
                      {EDUCATION_LEVELS.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Class</Label>
                  <Select value={form.class_level} onValueChange={v => setForm(p => ({ ...p, class_level: v, subject: '', subject_id: '', term: '', theme: '', theme_id: '', topic: '', topic_id: '' }))}>
                    <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                    <SelectContent>
                      {Object.values(CLASS_LEVELS_BY_EDUCATION).flat().map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {form.class_level && (
                <SyllabusSelector
                  classLevel={form.class_level}
                  onSelectionChange={(sel) => setForm(p => ({
                    ...p,
                    subject: sel.subject || '',
                    subject_id: sel.subjectId || '',
                    term: sel.term || '',
                    theme: sel.theme || '',
                    theme_id: sel.themeId || '',
                    topic: sel.topic || '',
                    topic_id: sel.topicId || '',
                  }))}
                  requireAll={true}
                  showTopic={true}
                />
              )}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Assign to Class</Label>
                  <Select value={form.class_id} onValueChange={v => setForm(p => ({ ...p, class_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Time (min)</Label>
                  <Input type="number" min={1} value={form.time_limit_minutes} onChange={e => setForm(p => ({ ...p, time_limit_minutes: Number(e.target.value) }))} />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label>Public (anyone can attempt)</Label>
                <Switch checked={form.is_public} onCheckedChange={v => setForm(p => ({ ...p, is_public: v }))} />
              </div>

              {/* Questions Builder */}
              <div className="border-t border-border pt-3 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-semibold">Questions ({form.questions.length})</Label>
                  <Button size="sm" variant="outline" onClick={addQuestion}><Plus className="h-3 w-3 mr-1" />Add Question</Button>
                </div>
                {form.questions.map((q, qi) => (
                  <Card key={qi} className="relative">
                    <CardContent className="pt-4 pb-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-muted-foreground shrink-0">Q{qi + 1}</span>
                        <Input
                          placeholder="Enter question"
                          value={q.question}
                          onChange={e => updateQuestion(qi, 'question', e.target.value)}
                          className="flex-1"
                        />
                        <Input
                          type="number" min={1} className="w-16"
                          value={q.marks}
                          onChange={e => updateQuestion(qi, 'marks', Number(e.target.value))}
                          title="Marks"
                        />
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive shrink-0" onClick={() => removeQuestion(qi)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {q.options.map((opt, oi) => (
                          <div key={oi} className="flex items-center gap-1">
                            <input
                              type="radio" name={`correct-${qi}`}
                              checked={q.correct_answer === oi}
                              onChange={() => updateQuestion(qi, 'correct_answer', oi)}
                              className="accent-primary"
                            />
                            <Input
                              placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                              value={opt}
                              onChange={e => updateOption(qi, oi, e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Button onClick={saveQuiz} className="w-full">
                Create {form.quiz_type === 'exam' ? 'Exam' : 'Quiz'} ({form.questions.reduce((s, q) => s + q.marks, 0)} marks)
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* AI Exam Generator */}
      {showAIGenerator && (
        <AIExamGenerator schoolId={schoolId} />
      )}

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : quizzes.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <FileQuestion className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No quizzes or exams yet. Create your first one.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {quizzes.map(quiz => (
            <Card key={quiz.id}>
              <CardContent className="py-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{quiz.title}</span>
                      <Badge variant={quiz.quiz_type === 'exam' ? 'default' : 'secondary'} className="text-[10px]">
                        {quiz.quiz_type}
                      </Badge>
                      <Badge variant={quiz.is_active ? 'default' : 'outline'} className="text-[10px]">
                        {quiz.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                      {quiz.is_public && <Badge variant="outline" className="text-[10px]">Public</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {quiz.subject && <span>{quiz.subject}</span>}
                      {quiz.class_name && <span> • {quiz.class_name}</span>}
                      <span> • {quiz.questions.length} questions</span>
                      <span> • {quiz.total_marks} marks</span>
                      <span> • {quiz.time_limit_minutes}min</span>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => viewResults(quiz.id)} title="View results">
                      <ClipboardCheck className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleActive(quiz.id, quiz.is_active)} title="Toggle active">
                      {quiz.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteQuiz(quiz.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Results Dialog */}
      <Dialog open={!!showResults} onOpenChange={() => setShowResults(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Quiz Results</DialogTitle></DialogHeader>
          {results.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">No attempts yet</p>
          ) : (
            <div className="space-y-2">
              {results.map((r: any) => (
                <div key={r.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{r.school_learners?.full_name}</p>
                    <p className="text-xs text-muted-foreground">{r.school_learners?.learner_uid}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{r.score}/{r.total_marks}</p>
                    <p className="text-xs text-muted-foreground">{r.percentage}%</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
