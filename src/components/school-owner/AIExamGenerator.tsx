import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Brain, Loader2, Download, Printer, RefreshCw } from 'lucide-react';
import { useAIRouter } from '@/hooks/useAIRouter';
import { SUBJECTS_BY_CLASS, CLASS_LEVELS_BY_EDUCATION, EDUCATION_LEVELS, TERMS } from '@/lib/constants';
import { toast } from 'sonner';

interface AIExamGeneratorProps {
  schoolId: string;
  defaultSubject?: string;
  defaultClass?: string;
}

export const AIExamGenerator = ({ schoolId, defaultSubject, defaultClass }: AIExamGeneratorProps) => {
  const [subject, setSubject] = useState(defaultSubject || '');
  const [classLevel, setClassLevel] = useState(defaultClass || '');
  const [term, setTerm] = useState('');
  const [topics, setTopics] = useState('');
  const [duration, setDuration] = useState('2 hours');
  const [mcqCount, setMcqCount] = useState('10');
  const [structuredCount, setStructuredCount] = useState('5');
  const [essayCount, setEssayCount] = useState('2');
  const [generatedExam, setGeneratedExam] = useState<any>(null);
  const { callAI, isLoading } = useAIRouter();

  const handleGenerate = async () => {
    if (!subject || !classLevel) {
      toast.error('Please select subject and class');
      return;
    }

    const result = await callAI({
      task: 'school_exam',
      messages: [{ role: 'user', content: `Generate an exam paper for ${subject}, ${classLevel}` }],
      context: {
        subject,
        classLevel,
        term,
        topics: topics ? topics.split(',').map(t => t.trim()) : [],
        duration,
        mcqCount: parseInt(mcqCount),
        structuredCount: parseInt(structuredCount),
        essayCount: parseInt(essayCount),
      },
    });

    if (result) {
      try {
        const jsonMatch = result.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          setGeneratedExam(JSON.parse(jsonMatch[0]));
          toast.success('Exam generated successfully!');
        }
      } catch {
        toast.error('Failed to parse exam. Please try again.');
      }
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Get available subjects for selected class
  const availableSubjects = classLevel && SUBJECTS_BY_CLASS[classLevel as keyof typeof SUBJECTS_BY_CLASS]
    ? SUBJECTS_BY_CLASS[classLevel as keyof typeof SUBJECTS_BY_CLASS]
    : [];

  // Get all classes
  const allClasses = EDUCATION_LEVELS.flatMap(level =>
    CLASS_LEVELS_BY_EDUCATION[level.id as keyof typeof CLASS_LEVELS_BY_EDUCATION]?.map(c => ({
      id: c.id,
      name: c.name,
    })) || []
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            AI Exam Generator
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Generate exam papers aligned with Uganda's curriculum using AI
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-2 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Class</Label>
              <Select value={classLevel} onValueChange={(v) => { setClassLevel(v); setSubject(''); }}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {allClasses.map(c => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Subject</Label>
              <Select value={subject} onValueChange={setSubject} disabled={!classLevel}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {availableSubjects.map(s => (
                    <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Term</Label>
              <Select value={term} onValueChange={setTerm}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {TERMS.map(t => (
                    <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Duration</Label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1 hour" className="text-xs">1 Hour</SelectItem>
                  <SelectItem value="1.5 hours" className="text-xs">1.5 Hours</SelectItem>
                  <SelectItem value="2 hours" className="text-xs">2 Hours</SelectItem>
                  <SelectItem value="2.5 hours" className="text-xs">2.5 Hours</SelectItem>
                  <SelectItem value="3 hours" className="text-xs">3 Hours</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-xs">Topics (comma separated, optional)</Label>
            <Input
              value={topics}
              onChange={e => setTopics(e.target.value)}
              placeholder="e.g., Fractions, Decimals, Percentages"
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label className="text-[10px]">MCQ Questions</Label>
              <Input value={mcqCount} onChange={e => setMcqCount(e.target.value)} type="number" className="h-7 text-xs" />
            </div>
            <div>
              <Label className="text-[10px]">Structured</Label>
              <Input value={structuredCount} onChange={e => setStructuredCount(e.target.value)} type="number" className="h-7 text-xs" />
            </div>
            <div>
              <Label className="text-[10px]">Essay</Label>
              <Input value={essayCount} onChange={e => setEssayCount(e.target.value)} type="number" className="h-7 text-xs" />
            </div>
          </div>

          <Button onClick={handleGenerate} disabled={isLoading} className="w-full h-9">
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating Exam...
              </>
            ) : (
              <>
                <Brain className="h-4 w-4 mr-2" />
                Generate Exam
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Exam Display */}
      {generatedExam && (
        <Card className="print:shadow-none print:border-0">
          <CardHeader className="p-4 pb-2 print:pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{generatedExam.title || 'Generated Exam'}</CardTitle>
              <div className="flex gap-1 print:hidden">
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={handlePrint}>
                  <Printer className="h-3 w-3 mr-1" /> Print
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={handleGenerate}>
                  <RefreshCw className="h-3 w-3 mr-1" /> Regenerate
                </Button>
              </div>
            </div>
            <div className="flex gap-2 text-xs text-muted-foreground">
              <span>Duration: {generatedExam.duration}</span>
              <span>•</span>
              <span>Total: {generatedExam.totalMarks} marks</span>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <ScrollArea className="max-h-[600px]">
              {generatedExam.sections?.map((section: any, si: number) => (
                <div key={si} className="mb-4">
                  <h3 className="font-bold text-sm mb-1">
                    Section {section.name}: {section.type === 'mcq' ? 'Multiple Choice' : section.type === 'structured' ? 'Structured Questions' : 'Essay Questions'}
                  </h3>
                  {section.instructions && (
                    <p className="text-xs text-muted-foreground italic mb-2">{section.instructions}</p>
                  )}
                  <Separator className="mb-2" />

                  {section.questions?.map((q: any, qi: number) => (
                    <div key={qi} className="mb-3 pl-2 border-l-2 border-border">
                      <p className="text-xs font-medium mb-1">
                        {qi + 1}. {q.question}
                        <Badge variant="outline" className="ml-2 text-[10px]">{q.marks || 1} mark{(q.marks || 1) > 1 ? 's' : ''}</Badge>
                      </p>

                      {section.type === 'mcq' && q.options?.map((opt: string, oi: number) => (
                        <p key={oi} className={`text-xs pl-4 ${oi === q.correct ? 'text-green-600 font-medium' : ''}`}>
                          {String.fromCharCode(65 + oi)}. {opt} {oi === q.correct && '✓'}
                        </p>
                      ))}

                      {section.type === 'structured' && q.parts?.map((part: any, pi: number) => (
                        <div key={pi} className="pl-4 mt-1">
                          <p className="text-xs">({part.part}) {part.question} [{part.marks} marks]</p>
                          <p className="text-[10px] text-green-600 italic">Answer: {part.answer}</p>
                        </div>
                      ))}

                      {section.type === 'essay' && q.guideline && (
                        <p className="text-[10px] text-muted-foreground pl-4 italic">
                          Marking guide: {q.guideline}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
