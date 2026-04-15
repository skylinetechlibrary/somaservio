import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageSquare, Send, FileText, BookOpen, Brain, Lightbulb, X, Loader2, Volume2, VolumeX, Play, Pause, Timer, Download, Save, Share2 } from 'lucide-react';
import { useAIRouter } from '@/hooks/useAIRouter';
import { toast } from 'sonner';

interface AIFileAssistantProps {
  fileContent: string;
  title: string;
  subject?: string;
  classLevel?: string;
  onClose: () => void;
}

type AssistantTab = 'chat' | 'summary' | 'quiz' | 'suggest';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface QuizQuestion {
  type: 'mcq' | 'short';
  question: string;
  options?: string[];
  correct?: number;
  answer?: string;
  explanation?: string;
}

// Format AI text: remove markdown artifacts, apply clean HTML
const formatAIText = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/#{1,6}\s*/g, '') // remove hashtags
    .replace(/\*\*([^*]+)\*\*/g, '$1') // bold markers to just text
    .replace(/\*([^*]+)\*/g, '$1') // italic markers to just text
    .replace(/^\s*[-•]\s*/gm, '→ ') // clean bullet points
    .replace(/\n{3,}/g, '\n\n') // collapse extra newlines
    .trim();
};

const AIFileAssistant = ({ fileContent, title, subject, classLevel, onClose }: AIFileAssistantProps) => {
  const [activeTab, setActiveTab] = useState<AssistantTab>('chat');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [summary, setSummary] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [suggestions, setSuggestions] = useState<any[] | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showAnswers, setShowAnswers] = useState(false);
  const [contentChunks, setContentChunks] = useState<string[]>([]);
  const [currentChunk, setCurrentChunk] = useState(0);
  // Quiz timer
  const [quizTimer, setQuizTimer] = useState(0);
  const [quizTimerActive, setQuizTimerActive] = useState(false);
  const [quizDuration, setQuizDuration] = useState(300); // 5 minutes default
  // TTS with highlighting
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [speakingWords, setSpeakingWords] = useState<string[]>([]);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const { callAI, isLoading } = useAIRouter();

  // Chunk the content for progressive processing
  useEffect(() => {
    if (fileContent) {
      const chunkSize = 6000;
      const chunks: string[] = [];
      for (let i = 0; i < fileContent.length; i += chunkSize) {
        chunks.push(fileContent.substring(i, i + chunkSize));
      }
      setContentChunks(chunks);
    }
  }, [fileContent]);

  // Get content up to current chunk level
  const getContentUpTo = useCallback((chunkIndex: number) => {
    return contentChunks.slice(0, chunkIndex + 1).join('');
  }, [contentChunks]);

  const fullContent = getContentUpTo(contentChunks.length - 1);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Quiz timer logic
  useEffect(() => {
    if (quizTimerActive && quizTimer > 0) {
      timerRef.current = setTimeout(() => setQuizTimer(t => t - 1), 1000);
      // Tick sound in last 10 seconds
      if (quizTimer <= 10 && quizTimer > 0) {
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.value = quizTimer <= 3 ? 880 : 660;
          gain.gain.value = 0.1;
          osc.start();
          osc.stop(ctx.currentTime + 0.1);
        } catch {}
      }
    } else if (quizTimerActive && quizTimer === 0) {
      setQuizTimerActive(false);
      setShowAnswers(true);
      // Time-up sound
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 440;
        gain.gain.value = 0.15;
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      } catch {}
      toast.info("Time's up! Answers revealed.");
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [quizTimerActive, quizTimer]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    const userMsg: ChatMessage = { role: 'user', content: input };
    setChatMessages(prev => [...prev, userMsg]);
    setInput('');

    let assistantContent = '';
    setChatMessages(prev => [...prev, { role: 'assistant', content: '' }]);

    await callAI({
      task: 'library_qa',
      messages: [
        { role: 'user', content: `Document content (full text):\n${fullContent}\n\nQuestion: ${input}` },
      ],
      context: { title, subject, classLevel },
      stream: true,
      onDelta: (delta) => {
        assistantContent += delta;
        setChatMessages(prev => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content: formatAIText(assistantContent) };
          return updated;
        });
      },
    });
  };

  const handleSummary = async () => {
    if (summary || isLoading) return;
    const result = await callAI({
      task: 'library_summary',
      messages: [{ role: 'user', content: `Summarize this full document:\n${fullContent}` }],
      context: { title, subject, classLevel },
    });
    if (result) setSummary(formatAIText(result));
  };

  const handleQuiz = async () => {
    if (quiz || isLoading) return;
    const result = await callAI({
      task: 'library_quiz',
      messages: [{ role: 'user', content: `Generate a quiz from this full content:\n${fullContent}` }],
      context: { title, subject, classLevel, questionCount: 5 },
    });
    if (result) {
      try {
        const jsonMatch = result.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          setQuiz(parsed);
          setQuizTimer(quizDuration);
          setQuizTimerActive(true);
          // Start sound
          try {
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.value = 523;
            gain.gain.value = 0.12;
            osc.start();
            osc.stop(ctx.currentTime + 0.3);
          } catch {}
        }
      } catch {
        setQuiz(null);
      }
    }
  };

  const handleSuggest = async () => {
    if (suggestions || isLoading) return;
    const result = await callAI({
      task: 'library_suggest',
      messages: [{ role: 'user', content: `Based on: ${title}` }],
      context: { title, subject, classLevel },
    });
    if (result) {
      try {
        const jsonMatch = result.match(/\[[\s\S]*\]/);
        if (jsonMatch) setSuggestions(JSON.parse(jsonMatch[0]));
      } catch {
        setSuggestions(null);
      }
    }
  };

  // Text-to-speech with word highlighting
  const speakWithHighlight = (text: string) => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setHighlightIndex(-1);
      setSpeakingWords([]);
      return;
    }

    const cleanText = formatAIText(text);
    const words = cleanText.split(/\s+/).filter(w => w.length > 0);
    setSpeakingWords(words);
    setIsSpeaking(true);
    setHighlightIndex(0);

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 0.9;
    
    // Use boundary event for word-level highlighting
    utterance.onboundary = (event) => {
      if (event.name === 'word') {
        const charIndex = event.charIndex;
        // Find which word index corresponds to this char position
        let pos = 0;
        for (let i = 0; i < words.length; i++) {
          const idx = cleanText.indexOf(words[i], pos);
          if (idx >= charIndex) {
            setHighlightIndex(i);
            break;
          }
          pos = idx + words[i].length;
        }
      }
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setHighlightIndex(-1);
      setSpeakingWords([]);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setHighlightIndex(-1);
    };

    window.speechSynthesis.speak(utterance);
  };

  // Download quiz as simple text format
  const downloadQuiz = () => {
    if (!quiz) return;
    let text = `Quiz: ${title}\n`;
    text += `Subject: ${subject || 'General'} | Class: ${classLevel || 'General'}\n`;
    text += '='.repeat(50) + '\n\n';
    
    quiz.forEach((q, i) => {
      text += `Question ${i + 1}: ${q.question}\n`;
      if (q.type === 'mcq' && q.options) {
        q.options.forEach((opt, j) => {
          text += `  ${String.fromCharCode(65 + j)}. ${opt}\n`;
        });
        text += `  Answer: ${String.fromCharCode(65 + (q.correct || 0))}\n`;
      }
      if (q.type === 'short') {
        text += `  Answer: ${q.answer}\n`;
      }
      if (q.explanation) {
        text += `  Explanation: ${q.explanation}\n`;
      }
      text += '\n';
    });

    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-${title.replace(/\s+/g, '-').substring(0, 30)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Quiz downloaded');
  };

  const tabs = [
    { id: 'chat' as const, icon: MessageSquare, label: 'Ask', action: undefined },
    { id: 'summary' as const, icon: FileText, label: 'Summary', action: handleSummary },
    { id: 'quiz' as const, icon: Brain, label: 'Quiz', action: handleQuiz },
    { id: 'suggest' as const, icon: Lightbulb, label: 'Suggest', action: handleSuggest },
  ];

  const handleTabClick = (tab: typeof tabs[0]) => {
    setActiveTab(tab.id);
    tab.action?.();
  };

  // Render formatted text with proper styling (no asterisks/hashtags)
  const renderFormattedText = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <br key={i} />;
      
      // Check if it's a heading-like line (all caps or short bold text)
      if (trimmed.length < 60 && trimmed === trimmed.toUpperCase() && trimmed.length > 3) {
        return <p key={i} className="font-bold text-xs mt-2 mb-1 text-foreground">{trimmed}</p>;
      }
      
      // Bullet points
      if (trimmed.startsWith('→ ') || trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
        return <p key={i} className="text-xs ml-2 my-0.5 text-foreground/90">{trimmed}</p>;
      }
      
      // Numbered items
      if (/^\d+[\.\)]\s/.test(trimmed)) {
        return <p key={i} className="text-xs ml-2 my-0.5 text-foreground/90">{trimmed}</p>;
      }
      
      return <p key={i} className="text-xs my-0.5 text-foreground/90">{trimmed}</p>;
    });
  };

  // Render text with word highlighting for TTS
  const renderHighlightedText = (text: string) => {
    if (!isSpeaking || speakingWords.length === 0) {
      return renderFormattedText(text);
    }
    
    return (
      <p className="text-xs leading-relaxed">
        {speakingWords.map((word, i) => (
          <span
            key={i}
            className={`${i === highlightIndex ? 'bg-primary/30 text-primary font-semibold rounded px-0.5' : ''} transition-colors duration-150`}
          >
            {word}{' '}
          </span>
        ))}
      </p>
    );
  };

  return (
    <Card className="border-border/50 shadow-lg">
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            AI Assistant
            {contentChunks.length > 1 && (
              <Badge variant="outline" className="text-[9px] ml-1">
                {contentChunks.length} sections
              </Badge>
            )}
          </CardTitle>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
            <X className="h-3 w-3" />
          </Button>
        </div>
        <div className="flex gap-1">
          {tabs.map(tab => (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs flex-1"
              onClick={() => handleTabClick(tab)}
            >
              <tab.icon className="h-3 w-3 mr-1" />
              {tab.label}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="p-3 pt-0">
        {/* Chat Tab */}
        {activeTab === 'chat' && (
          <div className="space-y-2">
            <ScrollArea className="h-[250px] pr-2">
              {chatMessages.length === 0 && (
                <div className="text-center py-8 text-muted-foreground text-xs">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Ask questions about this document</p>
                  <p className="text-[9px] mt-1 text-muted-foreground/70">
                    AI reads the full document ({contentChunks.length} section{contentChunks.length !== 1 ? 's' : ''})
                  </p>
                  <div className="flex flex-wrap gap-1 mt-3 justify-center">
                    {['What is this about?', 'Explain the key concepts', 'List the main points'].map(q => (
                      <Badge
                        key={q}
                        variant="outline"
                        className="cursor-pointer hover:bg-primary/10 text-[10px]"
                        onClick={() => setInput(q)}
                      >
                        {q}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {chatMessages.map((msg, i) => (
                <div key={i} className={`mb-2 ${msg.role === 'user' ? 'text-right' : ''}`}>
                  <div className={`inline-block max-w-[85%] rounded-lg px-3 py-2 text-xs ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted'
                  }`}>
                    {msg.role === 'assistant' ? (
                      <div>{renderFormattedText(msg.content || '...')}</div>
                    ) : msg.content}
                  </div>
                  {msg.role === 'assistant' && msg.content && (
                    <Button variant="ghost" size="icon" className="h-5 w-5 ml-1" onClick={() => speakWithHighlight(msg.content)}>
                      {isSpeaking ? <VolumeX className="h-3 w-3 text-primary" /> : <Volume2 className="h-3 w-3" />}
                    </Button>
                  )}
                </div>
              ))}
              <div ref={scrollRef} />
            </ScrollArea>
            <div className="flex gap-1">
              <Input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                placeholder="Ask about this document..."
                className="h-8 text-xs"
                disabled={isLoading}
              />
              <Button size="sm" className="h-8 px-2" onClick={handleSend} disabled={isLoading || !input.trim()}>
                {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
              </Button>
            </div>
          </div>
        )}

        {/* Summary Tab */}
        {activeTab === 'summary' && (
          <ScrollArea className="h-[300px]">
            {isLoading && !summary ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-xs text-muted-foreground">Generating summary...</span>
              </div>
            ) : summary ? (
              <div className="space-y-2">
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => speakWithHighlight(summary)}>
                    {isSpeaking ? <VolumeX className="h-3 w-3 mr-1" /> : <Volume2 className="h-3 w-3 mr-1" />}
                    {isSpeaking ? 'Stop' : 'Read'}
                  </Button>
                </div>
                <div className="px-1">
                  {isSpeaking ? renderHighlightedText(summary) : renderFormattedText(summary)}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-xs">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Click Summary to generate</p>
              </div>
            )}
          </ScrollArea>
        )}

        {/* Quiz Tab */}
        {activeTab === 'quiz' && (
          <ScrollArea className="h-[300px]">
            {isLoading && !quiz ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-xs text-muted-foreground">Generating quiz...</span>
              </div>
            ) : quiz ? (
              <div className="space-y-3">
                {/* Timer bar */}
                {quizTimerActive && (
                  <div className={`flex items-center justify-center gap-2 p-2 rounded-lg border ${quizTimer <= 30 ? 'border-destructive bg-destructive/10' : 'border-primary/30 bg-primary/5'}`}>
                    <Timer className={`h-4 w-4 ${quizTimer <= 10 ? 'text-destructive animate-pulse' : 'text-primary'}`} />
                    <span className={`text-sm font-mono font-bold ${quizTimer <= 10 ? 'text-destructive animate-pulse' : 'text-primary'}`}>
                      {formatTime(quizTimer)}
                    </span>
                  </div>
                )}

                {quiz.map((q, i) => (
                  <div key={i} className="border rounded-lg p-2 space-y-1">
                    <p className="text-xs font-medium">Q{i + 1}: {q.question}</p>
                    {q.type === 'mcq' && q.options?.map((opt, j) => (
                      <Button
                        key={j}
                        variant={selectedAnswers[i] === j ? (showAnswers ? (j === q.correct ? 'default' : 'destructive') : 'default') : 'outline'}
                        size="sm"
                        className={`h-auto py-1 px-2 text-[10px] w-full justify-start ${
                          showAnswers && j === q.correct ? 'bg-green-500/20 border-green-500' : ''
                        }`}
                        onClick={() => !showAnswers && setSelectedAnswers(prev => ({ ...prev, [i]: j }))}
                      >
                        {String.fromCharCode(65 + j)}. {opt}
                      </Button>
                    ))}
                    {q.type === 'short' && (
                      <p className="text-[10px] text-muted-foreground italic">
                        {showAnswers ? `Answer: ${q.answer}` : 'Short answer question'}
                      </p>
                    )}
                    {showAnswers && q.explanation && (
                      <p className="text-[10px] text-muted-foreground bg-muted p-1 rounded">
                        💡 {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
                
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    className="flex-1 h-7 text-xs"
                    onClick={() => {
                      setShowAnswers(!showAnswers);
                      if (!showAnswers) setQuizTimerActive(false);
                    }}
                  >
                    {showAnswers ? 'Hide Answers' : 'Check Answers'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={downloadQuiz}
                    title="Download quiz"
                  >
                    <Download className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-xs">
                <Brain className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Click Quiz to generate</p>
              </div>
            )}
          </ScrollArea>
        )}

        {/* Suggestions Tab */}
        {activeTab === 'suggest' && (
          <ScrollArea className="h-[300px]">
            {isLoading && !suggestions ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-xs text-muted-foreground">Finding suggestions...</span>
              </div>
            ) : suggestions ? (
              <div className="space-y-2">
                {suggestions.map((s: any, i: number) => (
                  <Card key={i} className="border-border/50">
                    <CardContent className="p-2">
                      <p className="text-xs font-medium">{s.title}</p>
                      <p className="text-[10px] text-muted-foreground">{s.reason}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-xs">
                <Lightbulb className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Click Suggest for related topics</p>
              </div>
            )}
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};

export default AIFileAssistant;
