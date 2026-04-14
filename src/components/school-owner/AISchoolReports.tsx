import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { BarChart3, Loader2, TrendingUp, TrendingDown, Target, BookOpen } from 'lucide-react';
import { useAIRouter } from '@/hooks/useAIRouter';

interface AISchoolReportsProps {
  schoolId: string;
  performanceData?: any;
}

export const AISchoolReports = ({ schoolId, performanceData }: AISchoolReportsProps) => {
  const [report, setReport] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'report' | 'recommend'>('report');
  const { callAI, isLoading } = useAIRouter();

  const handleGenerateReport = async () => {
    const dataStr = performanceData
      ? JSON.stringify(performanceData)
      : 'No specific data provided. Generate a sample template for school performance analysis.';

    let reportContent = '';
    setReport('');

    await callAI({
      task: 'school_report',
      messages: [{ role: 'user', content: `Generate a performance report based on:\n${dataStr}` }],
      context: {},
      stream: true,
      onDelta: (delta) => {
        reportContent += delta;
        setReport(reportContent);
      },
    });
  };

  const handleRecommendations = async () => {
    const result = await callAI({
      task: 'school_recommend',
      messages: [{ role: 'user', content: `Provide recommendations based on: ${JSON.stringify(performanceData || {})}` }],
      context: {},
    });

    if (result) {
      try {
        const jsonMatch = result.match(/\{[\s\S]*\}/);
        if (jsonMatch) setRecommendations(JSON.parse(jsonMatch[0]));
      } catch {
        setRecommendations(null);
      }
    }
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          AI Reports & Insights
        </CardTitle>
        <div className="flex gap-1 mt-1">
          <Button
            variant={activeTab === 'report' ? 'default' : 'outline'}
            size="sm"
            className="h-7 text-xs flex-1"
            onClick={() => { setActiveTab('report'); handleGenerateReport(); }}
          >
            <TrendingUp className="h-3 w-3 mr-1" /> Report
          </Button>
          <Button
            variant={activeTab === 'recommend' ? 'default' : 'outline'}
            size="sm"
            className="h-7 text-xs flex-1"
            onClick={() => { setActiveTab('recommend'); handleRecommendations(); }}
          >
            <Target className="h-3 w-3 mr-1" /> Recommendations
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {activeTab === 'report' && (
          <ScrollArea className="max-h-[400px]">
            {isLoading && !report ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-xs text-muted-foreground">Generating report...</span>
              </div>
            ) : report ? (
              <div className="prose prose-xs dark:prose-invert max-w-none text-xs whitespace-pre-wrap">
                {report}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-xs">
                <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Click Report to generate performance analysis</p>
              </div>
            )}
          </ScrollArea>
        )}

        {activeTab === 'recommend' && (
          <ScrollArea className="max-h-[400px]">
            {isLoading && !recommendations ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-xs text-muted-foreground">Analyzing...</span>
              </div>
            ) : recommendations ? (
              <div className="space-y-3">
                {recommendations.weakAreas?.length > 0 && (
                  <div>
                    <p className="text-xs font-medium flex items-center gap-1 mb-1">
                      <TrendingDown className="h-3 w-3 text-orange-500" /> Areas to Improve
                    </p>
                    {recommendations.weakAreas.map((a: string, i: number) => (
                      <Badge key={i} variant="outline" className="text-[10px] mr-1 mb-1">{a}</Badge>
                    ))}
                  </div>
                )}
                <Separator />
                {recommendations.topicsToReview?.length > 0 && (
                  <div>
                    <p className="text-xs font-medium flex items-center gap-1 mb-1">
                      <BookOpen className="h-3 w-3 text-blue-500" /> Topics to Review
                    </p>
                    {recommendations.topicsToReview.map((t: string, i: number) => (
                      <p key={i} className="text-[10px] pl-2">• {t}</p>
                    ))}
                  </div>
                )}
                <Separator />
                {recommendations.studyTips?.length > 0 && (
                  <div>
                    <p className="text-xs font-medium flex items-center gap-1 mb-1">
                      <Target className="h-3 w-3 text-green-500" /> Study Tips
                    </p>
                    {recommendations.studyTips.map((t: string, i: number) => (
                      <p key={i} className="text-[10px] pl-2">• {t}</p>
                    ))}
                  </div>
                )}
                {recommendations.encouragement && (
                  <>
                    <Separator />
                    <p className="text-xs italic text-muted-foreground">
                      💪 {recommendations.encouragement}
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-xs">
                <Target className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Click Recommendations for personalized tips</p>
              </div>
            )}
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};
