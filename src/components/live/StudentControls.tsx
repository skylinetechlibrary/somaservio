import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Hand, MessageCircleQuestion, ThumbsUp, Heart, Flame } from 'lucide-react';
import { useLiveClassroom } from '@/hooks/useLiveClassroom';

interface StudentControlsProps {
  sessionId: string;
}

const StudentControls = ({ sessionId }: StudentControlsProps) => {
  const {
    hasRaisedHand,
    raiseHand,
    lowerHand,
    askQuestion,
    sendReaction,
  } = useLiveClassroom(sessionId, false);

  const [questionText, setQuestionText] = useState('');
  const [isQuestionOpen, setIsQuestionOpen] = useState(false);
  const [showReactions, setShowReactions] = useState(false);

  const handleRaiseHand = () => {
    if (hasRaisedHand) {
      lowerHand();
    } else {
      raiseHand();
    }
  };

  const handleSubmitQuestion = () => {
    if (questionText.trim()) {
      askQuestion(questionText);
      setQuestionText('');
      setIsQuestionOpen(false);
    }
  };

  const handleReaction = (reaction: 'like' | 'love' | 'clap' | 'fire' | 'question') => {
    sendReaction(reaction);
    setShowReactions(false);
  };

  const reactions = [
    { type: 'like' as const, icon: ThumbsUp, label: '👍', color: 'text-blue-500' },
    { type: 'love' as const, icon: Heart, label: '❤️', color: 'text-red-500' },
    { type: 'clap' as const, icon: null, label: '👏', color: '' },
    { type: 'fire' as const, icon: Flame, label: '🔥', color: 'text-orange-500' },
  ];

  return (
    <div className="flex items-center justify-center gap-2 p-2 bg-card border-t">
      {/* Raise Hand Button */}
      <Button
        onClick={handleRaiseHand}
        variant={hasRaisedHand ? 'default' : 'secondary'}
        size="sm"
        className={`gap-1 ${hasRaisedHand ? 'bg-yellow-500 hover:bg-yellow-600' : ''}`}
      >
        <Hand className="h-4 w-4" />
        <span className="hidden sm:inline">{hasRaisedHand ? 'Lower' : 'Raise'}</span>
      </Button>

      {/* Ask Question Button */}
      <Dialog open={isQuestionOpen} onOpenChange={setIsQuestionOpen}>
        <DialogTrigger asChild>
          <Button variant="secondary" size="sm" className="gap-1">
            <MessageCircleQuestion className="h-4 w-4" />
            <span className="hidden sm:inline">Question</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ask a Question</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Type your question..."
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmitQuestion()}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsQuestionOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmitQuestion} disabled={!questionText.trim()}>
                Submit
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reactions */}
      <div className="relative">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowReactions(!showReactions)}
        >
          👍
        </Button>
        
        {showReactions && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 flex gap-1 bg-card border rounded-full p-1 shadow-lg">
            {reactions.map((reaction) => (
              <button
                key={reaction.type}
                onClick={() => handleReaction(reaction.type)}
                className="p-2 hover:bg-muted rounded-full transition-transform hover:scale-125 text-lg"
              >
                {reaction.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentControls;
