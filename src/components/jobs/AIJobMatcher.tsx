import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Brain, Loader2, Copy, Sparkles, FileText, UserCheck } from 'lucide-react';
import { useAIRouter } from '@/hooks/useAIRouter';
import { toast } from 'sonner';

interface AIJobMatcherProps {
  mode: 'employer' | 'seeker';
  jobDescription?: string;
  candidateProfile?: string;
  onInsertText?: (text: string) => void;
}

const AIJobMatcher = ({ mode, jobDescription, candidateProfile, onInsertText }: AIJobMatcherProps) => {
  const [matchResult, setMatchResult] = useState<any>(null);
  const [generatedText, setGeneratedText] = useState('');
  const [inputText, setInputText] = useState('');
  const [activeAction, setActiveAction] = useState<'match' | 'generate' | 'enhance' | null>(null);
  const { callAI, isLoading } = useAIRouter();

  const handleMatch = async () => {
    if (!jobDescription && !candidateProfile && !inputText) {
      toast.error('Please provide job description or candidate profile');
      return;
    }
    setActiveAction('match');

    const content = mode === 'employer'
      ? `Job Description:\n${jobDescription || inputText}\n\nCandidate Profile:\n${candidateProfile || 'General candidate'}`
      : `Candidate Profile:\n${candidateProfile || inputText}\n\nJob Description:\n${jobDescription || 'General job'}`;

    const result = await callAI({
      task: 'jobs_match',
      messages: [{ role: 'user', content }],
      context: {},
    });

    if (result) {
      try {
        const jsonMatch = result.match(/\{[\s\S]*\}/);
        if (jsonMatch) setMatchResult(JSON.parse(jsonMatch[0]));
      } catch {
        toast.error('Failed to parse match results');
      }
    }
    setActiveAction(null);
  };

  const handleGenerate = async () => {
    setActiveAction('generate');
    let result: string | null = null;

    if (mode === 'employer') {
      result = await callAI({
        task: 'jobs_description',
        messages: [{ role: 'user', content: `Generate a job description based on: ${inputText || 'A teaching position in Uganda'}` }],
        context: {},
      });
    } else {
      result = await callAI({
        task: 'jobs_cv_enhance',
        messages: [{ role: 'user', content: `Enhance this profile/CV text:\n${inputText || candidateProfile || ''}` }],
        context: {},
      });
    }

    if (result) setGeneratedText(result);
    setActiveAction(null);
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          AI {mode === 'employer' ? 'Recruiting' : 'Career'} Assistant
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-3">
        <Textarea
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          placeholder={mode === 'employer'
            ? 'Paste job requirements or describe the position...'
            : 'Paste your CV/profile text or describe your experience...'
          }
          className="text-xs min-h-[80px]"
        />

        <div className="flex gap-1.5">
          <Button
            size="sm"
            className="h-7 text-xs flex-1"
            onClick={handleMatch}
            disabled={isLoading}
          >
            {isLoading && activeAction === 'match' ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <UserCheck className="h-3 w-3 mr-1" />}
            {mode === 'employer' ? 'Match Candidates' : 'Check Match'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs flex-1"
            onClick={handleGenerate}
            disabled={isLoading}
          >
            {isLoading && activeAction === 'generate' ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <FileText className="h-3 w-3 mr-1" />}
            {mode === 'employer' ? 'Generate JD' : 'Enhance CV'}
          </Button>
        </div>

        {/* Match Results */}
        {matchResult && (
          <Card className="border-border/50 bg-muted/30">
            <CardContent className="p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Match Score</span>
                <Badge
                  variant={matchResult.matchPercentage >= 70 ? 'default' : 'secondary'}
                  className={matchResult.matchPercentage >= 70 ? 'bg-green-500' : ''}
                >
                  {matchResult.matchPercentage}%
                </Badge>
              </div>
              <Separator />
              {matchResult.matchingPoints?.length > 0 && (
                <div>
                  <p className="text-[10px] font-medium text-green-600 mb-1">✓ Matching Points</p>
                  {matchResult.matchingPoints.map((p: string, i: number) => (
                    <p key={i} className="text-[10px] pl-2">• {p}</p>
                  ))}
                </div>
              )}
              {matchResult.gaps?.length > 0 && (
                <div>
                  <p className="text-[10px] font-medium text-orange-500 mb-1">⚠ Gaps</p>
                  {matchResult.gaps.map((g: string, i: number) => (
                    <p key={i} className="text-[10px] pl-2">• {g}</p>
                  ))}
                </div>
              )}
              {matchResult.summary && (
                <p className="text-[10px] text-muted-foreground italic">{matchResult.summary}</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Generated Text */}
        {generatedText && (
          <Card className="border-border/50 bg-muted/30">
            <CardContent className="p-3">
              <div className="flex justify-end gap-1 mb-1">
                <Button variant="ghost" size="sm" className="h-5 text-[10px]" onClick={() => copyText(generatedText)}>
                  <Copy className="h-3 w-3 mr-1" /> Copy
                </Button>
                {onInsertText && (
                  <Button variant="ghost" size="sm" className="h-5 text-[10px]" onClick={() => onInsertText(generatedText)}>
                    Use This
                  </Button>
                )}
              </div>
              <ScrollArea className="max-h-[200px]">
                <p className="text-xs whitespace-pre-wrap">{generatedText}</p>
              </ScrollArea>
            </CardContent>
          </Card>
        )}
      </CardContent>
    </Card>
  );
};

export default AIJobMatcher;
