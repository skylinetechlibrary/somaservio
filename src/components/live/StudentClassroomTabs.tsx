import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MessageCircle, Hand, BarChart3, MessageCircleQuestion, Send } from 'lucide-react';
import { useLiveClassroom } from '@/hooks/useLiveClassroom';

interface StudentClassroomTabsProps {
  sessionId: string;
}

const StudentClassroomTabs = ({ sessionId }: StudentClassroomTabsProps) => {
  const {
    raisedHands,
    questions,
    polls,
    askQuestion,
    respondToPoll,
  } = useLiveClassroom(sessionId, false);

  const [questionText, setQuestionText] = useState('');
  const [myPollResponses, setMyPollResponses] = useState<Record<string, string>>({});

  const handleSubmitQuestion = () => {
    if (questionText.trim()) {
      askQuestion(questionText);
      setQuestionText('');
    }
  };

  const handlePollResponse = (pollId: string, response: string) => {
    respondToPoll(pollId, response);
    setMyPollResponses(prev => ({ ...prev, [pollId]: response }));
  };

  return (
    <Tabs defaultValue="qa" className="flex-1 flex flex-col">
      <TabsList className="grid grid-cols-3 mx-2">
        <TabsTrigger value="qa" className="text-xs gap-1">
          <MessageCircleQuestion className="h-3 w-3" />
          Q&A
          <Badge variant="secondary" className="text-[10px] px-1">{questions.length}</Badge>
        </TabsTrigger>
        <TabsTrigger value="hands" className="text-xs gap-1">
          <Hand className="h-3 w-3" />
          Hands
          <Badge variant="secondary" className="text-[10px] px-1">{raisedHands.length}</Badge>
        </TabsTrigger>
        <TabsTrigger value="polls" className="text-xs gap-1">
          <BarChart3 className="h-3 w-3" />
          Polls
        </TabsTrigger>
      </TabsList>

      {/* Q&A Tab */}
      <TabsContent value="qa" className="flex-1 flex flex-col m-0">
        <ScrollArea className="flex-1 p-2">
          <div className="space-y-2">
            {questions.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No questions yet. Be the first to ask!
              </p>
            ) : (
              questions.map((question) => (
                <div 
                  key={question.id} 
                  className={`p-2 rounded-lg ${question.is_pinned ? 'bg-primary/10 border border-primary/20' : 'bg-muted/50'}`}
                >
                  <div className="flex items-start gap-2">
                    <Avatar className="h-5 w-5 flex-shrink-0">
                      <AvatarImage src={question.profile?.avatar_url} />
                      <AvatarFallback className="text-[10px]">
                        {question.profile?.first_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1">
                        <p className="text-[10px] font-medium text-muted-foreground">
                          {question.profile?.first_name}
                        </p>
                        {question.is_pinned && (
                          <Badge className="text-[8px] px-1 py-0 bg-primary/20 text-primary">
                            Pinned
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs mt-0.5">{question.question}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
        <div className="p-2 border-t">
          <div className="flex gap-2">
            <Input
              placeholder="Ask a question..."
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmitQuestion()}
              className="text-sm h-8"
            />
            <Button size="icon" className="h-8 w-8" onClick={handleSubmitQuestion} disabled={!questionText.trim()}>
              <Send className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </TabsContent>

      {/* Hands Tab */}
      <TabsContent value="hands" className="flex-1 m-0 p-2">
        <ScrollArea className="h-full">
          <div className="space-y-2">
            {raisedHands.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No hands raised right now
              </p>
            ) : (
              raisedHands.map((hand, idx) => (
                <div key={hand.id} className="flex items-center gap-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <span className="text-xs font-bold text-yellow-600 w-5">{idx + 1}</span>
                  <Hand className="h-4 w-4 text-yellow-600 flex-shrink-0" />
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={hand.profile?.avatar_url} />
                    <AvatarFallback className="text-xs">
                      {hand.profile?.first_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <p className="text-xs font-medium truncate">
                    {hand.profile?.first_name} {hand.profile?.last_name}
                  </p>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </TabsContent>

      {/* Polls Tab */}
      <TabsContent value="polls" className="flex-1 m-0 p-2">
        <ScrollArea className="h-full">
          <div className="space-y-3">
            {polls.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No active polls right now
              </p>
            ) : (
              polls.map((poll) => {
                const hasVoted = myPollResponses[poll.id];
                const totalResponses = poll.responses?.length || 0;
                const responseCounts = poll.responses?.reduce((acc, r) => {
                  acc[r.response] = (acc[r.response] || 0) + 1;
                  return acc;
                }, {} as Record<string, number>) || {};

                return (
                  <div key={poll.id} className="p-3 bg-muted/50 rounded-lg">
                    <p className="text-sm font-medium mb-3">{poll.question}</p>
                    <div className="space-y-2">
                      {poll.options.map((option, idx) => {
                        const count = responseCounts[option] || 0;
                        const percentage = totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0;
                        const isSelected = myPollResponses[poll.id] === option;

                        return (
                          <button
                            key={idx}
                            onClick={() => !hasVoted && handlePollResponse(poll.id, option)}
                            disabled={!!hasVoted}
                            className={`w-full relative overflow-hidden rounded-lg border transition-all ${
                              isSelected 
                                ? 'border-primary bg-primary/10' 
                                : hasVoted 
                                  ? 'border-muted' 
                                  : 'border-border hover:border-primary/50'
                            }`}
                          >
                            {hasVoted && (
                              <div 
                                className="absolute inset-0 bg-primary/10" 
                                style={{ width: `${percentage}%` }}
                              />
                            )}
                            <div className="relative flex items-center justify-between p-2 text-sm">
                              <span className={isSelected ? 'font-medium' : ''}>{option}</span>
                              {hasVoted && (
                                <span className="text-xs text-muted-foreground">{percentage}%</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-2 text-center">
                      {totalResponses} vote{totalResponses !== 1 ? 's' : ''}
                      {hasVoted && ' • You voted'}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </TabsContent>
    </Tabs>
  );
};

export default StudentClassroomTabs;
