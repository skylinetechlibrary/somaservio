import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { 
  Users, Hand, MessageCircleQuestion, BarChart3, 
  Check, X, Pin, Trash2, Plus, Download
} from 'lucide-react';
import { useLiveClassroom } from '@/hooks/useLiveClassroom';
import { toCsv } from '@/lib/csv';

interface TeacherDashboardProps {
  sessionId: string;
}

const TeacherDashboard = ({ sessionId }: TeacherDashboardProps) => {
  const {
    attendance,
    raisedHands,
    questions,
    polls,
    recentReactions,
    answerHand,
    dismissHand,
    clearAllHands,
    answerQuestion,
    pinQuestion,
    dismissQuestion,
    clearAllQuestions,
    createPoll,
    endPoll,
    blockUser,
  } = useLiveClassroom(sessionId, true);

  const [pollQuestion, setPollQuestion] = useState('');
  const [pollType, setPollType] = useState<'yes_no' | 'multiple_choice'>('yes_no');
  const [pollOptions, setPollOptions] = useState(['', '', '', '']);
  const [isPollDialogOpen, setIsPollDialogOpen] = useState(false);

  const handleCreatePoll = () => {
    if (!pollQuestion.trim()) return;
    
    const options = pollType === 'multiple_choice' 
      ? pollOptions.filter(o => o.trim()) 
      : [];
    
    createPoll(pollQuestion, pollType, options);
    setPollQuestion('');
    setPollOptions(['', '', '', '']);
    setIsPollDialogOpen(false);
  };

  const exportAttendance = () => {
    const csv = toCsv([
      ['Name', 'Joined At', 'Left At', 'Minutes'],
      ...attendance.map(a => [
        `${a.profile?.first_name || ''} ${a.profile?.last_name || ''}`.trim(),
        a.joined_at,
        a.left_at || 'Still in session',
        a.total_minutes.toString()
      ])
    ]);

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance_${sessionId}.csv`;
    link.click();
  };

  const reactionCounts = recentReactions.reduce((acc, r) => {
    acc[r.reaction] = (acc[r.reaction] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="h-full flex flex-col bg-card border-l">
      <Tabs defaultValue="attendance" className="flex-1 flex flex-col">
        <TabsList className="grid grid-cols-4 mx-2 mt-2">
          <TabsTrigger value="attendance" className="text-xs gap-1 px-1">
            <Users className="h-3 w-3" />
            <span className="hidden sm:inline">Students</span>
            <Badge variant="secondary" className="text-[10px] px-1">{attendance.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="hands" className="text-xs gap-1 px-1">
            <Hand className="h-3 w-3" />
            <span className="hidden sm:inline">Hands</span>
            <Badge variant="secondary" className="text-[10px] px-1">{raisedHands.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="questions" className="text-xs gap-1 px-1">
            <MessageCircleQuestion className="h-3 w-3" />
            <span className="hidden sm:inline">Q&A</span>
            <Badge variant="secondary" className="text-[10px] px-1">{questions.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="polls" className="text-xs gap-1 px-1">
            <BarChart3 className="h-3 w-3" />
            <span className="hidden sm:inline">Polls</span>
          </TabsTrigger>
        </TabsList>

        {/* Attendance Tab */}
        <TabsContent value="attendance" className="flex-1 flex flex-col m-0 p-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">{attendance.length} students joined</span>
            <Button variant="ghost" size="sm" onClick={exportAttendance} className="text-xs gap-1">
              <Download className="h-3 w-3" />
              Export
            </Button>
          </div>
          <ScrollArea className="flex-1">
            <div className="space-y-2">
              {attendance.map((record) => (
                <div key={record.id} className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={record.profile?.avatar_url} />
                    <AvatarFallback className="text-xs">
                      {record.profile?.first_name?.[0]}{record.profile?.last_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">
                      {record.profile?.first_name} {record.profile?.last_name}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {record.total_minutes}m • {record.left_at ? 'Left' : 'Active'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Raised Hands Tab */}
        <TabsContent value="hands" className="flex-1 flex flex-col m-0 p-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">{raisedHands.length} hands raised</span>
            {raisedHands.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAllHands} className="text-xs text-destructive">
                Clear All
              </Button>
            )}
          </div>
          <ScrollArea className="flex-1">
            <div className="space-y-2">
              {raisedHands.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">No hands raised</p>
              ) : (
                raisedHands.map((hand) => (
                  <div key={hand.id} className="flex items-center gap-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                    <Hand className="h-4 w-4 text-yellow-600 flex-shrink-0" />
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={hand.profile?.avatar_url} />
                      <AvatarFallback className="text-xs">
                        {hand.profile?.first_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">
                        {hand.profile?.first_name} {hand.profile?.last_name}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => answerHand(hand.id)}>
                        <Check className="h-3 w-3 text-green-600" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => dismissHand(hand.id)}>
                        <X className="h-3 w-3 text-red-600" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Q&A Tab */}
        <TabsContent value="questions" className="flex-1 flex flex-col m-0 p-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">{questions.length} questions</span>
            {questions.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAllQuestions} className="text-xs text-destructive">
                Clear All
              </Button>
            )}
          </div>
          <ScrollArea className="flex-1">
            <div className="space-y-2">
              {questions.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">No questions yet</p>
              ) : (
                questions.map((question) => (
                  <div key={question.id} className={`p-2 rounded-lg ${question.is_pinned ? 'bg-primary/10 border border-primary/20' : 'bg-muted/50'}`}>
                    <div className="flex items-start gap-2">
                      <Avatar className="h-5 w-5 flex-shrink-0">
                        <AvatarImage src={question.profile?.avatar_url} />
                        <AvatarFallback className="text-[10px]">
                          {question.profile?.first_name?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-medium text-muted-foreground">
                          {question.profile?.first_name}
                          {question.is_pinned && <Badge variant="secondary" className="ml-1 text-[8px]">Pinned</Badge>}
                        </p>
                        <p className="text-xs mt-0.5">{question.question}</p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-1 mt-2">
                      <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => pinQuestion(question.id)}>
                        <Pin className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => answerQuestion(question.id)}>
                        <Check className="h-3 w-3 text-green-600" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => dismissQuestion(question.id)}>
                        <Trash2 className="h-3 w-3 text-red-600" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Polls Tab */}
        <TabsContent value="polls" className="flex-1 flex flex-col m-0 p-2">
          <Dialog open={isPollDialogOpen} onOpenChange={setIsPollDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="w-full mb-2 gap-1">
                <Plus className="h-3 w-3" />
                Create Poll
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Poll</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="Poll question..."
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                />
                
                <RadioGroup value={pollType} onValueChange={(v) => setPollType(v as 'yes_no' | 'multiple_choice')}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="yes_no" id="yes_no" />
                    <Label htmlFor="yes_no">Yes/No</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="multiple_choice" id="multiple_choice" />
                    <Label htmlFor="multiple_choice">Multiple Choice (A/B/C/D)</Label>
                  </div>
                </RadioGroup>

                {pollType === 'multiple_choice' && (
                  <div className="space-y-2">
                    {['A', 'B', 'C', 'D'].map((letter, idx) => (
                      <Input
                        key={letter}
                        placeholder={`Option ${letter}...`}
                        value={pollOptions[idx]}
                        onChange={(e) => {
                          const newOptions = [...pollOptions];
                          newOptions[idx] = e.target.value;
                          setPollOptions(newOptions);
                        }}
                      />
                    ))}
                  </div>
                )}

                <Button onClick={handleCreatePoll} className="w-full" disabled={!pollQuestion.trim()}>
                  Create Poll
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <ScrollArea className="flex-1">
            <div className="space-y-3">
              {polls.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">No active polls</p>
              ) : (
                polls.map((poll) => {
                  const totalResponses = poll.responses?.length || 0;
                  const responseCounts = poll.responses?.reduce((acc, r) => {
                    acc[r.response] = (acc[r.response] || 0) + 1;
                    return acc;
                  }, {} as Record<string, number>) || {};

                  return (
                    <div key={poll.id} className="p-3 bg-muted/50 rounded-lg">
                      <p className="text-sm font-medium mb-2">{poll.question}</p>
                      <div className="space-y-1">
                        {poll.options.map((option, idx) => {
                          const count = responseCounts[option] || 0;
                          const percentage = totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0;
                          return (
                            <div key={idx} className="relative">
                              <div 
                                className="absolute inset-0 bg-primary/20 rounded" 
                                style={{ width: `${percentage}%` }}
                              />
                              <div className="relative flex items-center justify-between p-1.5 text-xs">
                                <span>{option}</span>
                                <span className="font-medium">{count} ({percentage}%)</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-between mt-2 pt-2 border-t">
                        <span className="text-[10px] text-muted-foreground">{totalResponses} responses</span>
                        <Button size="sm" variant="destructive" className="text-xs h-6" onClick={() => endPoll(poll.id)}>
                          End Poll
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>

          {/* Reactions Summary */}
          {Object.keys(reactionCounts).length > 0 && (
            <div className="mt-2 pt-2 border-t">
              <p className="text-xs text-muted-foreground mb-1">Recent Reactions</p>
              <div className="flex gap-2">
                {Object.entries(reactionCounts).map(([reaction, count]) => (
                  <Badge key={reaction} variant="secondary" className="text-xs">
                    {reaction === 'like' && '👍'}
                    {reaction === 'love' && '❤️'}
                    {reaction === 'clap' && '👏'}
                    {reaction === 'fire' && '🔥'}
                    {count}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TeacherDashboard;
