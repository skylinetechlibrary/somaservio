import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { MessageSquare, Send, FileText, BookOpen, Brain, Lightbulb, X, Loader2, Volume2 } from 'lucide-react';
import { useAIRouter } from '@/hooks/useAIRouter';
import ReactMarkdown from 'react-markdown';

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

const AIFileAssistant = ({ fileContent, title, subject, classLevel, onClose }: AIFileAssistantProps) => {
  const [activeTab, setActiveTab] = useState<AssistantTab>('chat');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [summary, setSummary] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<any[] | null>(null);
  const [suggestions, setSuggestions] = useState<any[] | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showAnswers, setShowAnswers] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { callAI, isLoading } = useAIRouter();

  // Limit content to avoid token overflow
  const truncatedContent = fileContent.substring(0, 8000);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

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
        { role: 'user', content: `Document content:\n${truncatedContent}\n\nQuestion: ${input}` },
      ],
      context: { title, subject, classLevel },
      stream: true,
      onDelta: (delta) => {
        assistantContent += delta;
        setChatMessages(prev => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content: assistantContent };
          return updated;
        });
      },
    });
  };

  const handleSummary = async () => {
    if (summary || isLoading) return;
    const result = await callAI({
      task: 'library_summary',
      messages: [{ role: 'user', content: `Summarize this document:\n${truncatedContent}` }],
      context: { title, subject, classLevel },
    });
    if (result) setSummary(result);
  };

  const handleQuiz = async () => {
    if (quiz || isLoading) return;
    const result = await callAI({
      task: 'library_quiz',
      messages: [{ role: 'user', content: `Generate a quiz from this content:\n${truncatedContent}` }],
      context: { title, subject, classLevel, questionCount: 5 },
    });
    if (result) {
      try {
        // Extract JSON from response
        const jsonMatch = result.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          setQuiz(JSON.parse(jsonMatch[0]));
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

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <Card className="border-border/50 shadow-lg">
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            AI Assistant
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
                  <div className="flex flex-wrap gap-1 mt-3 justify-center">
                    {['What is this about?', 'Explain the key concepts', 'List the main points'].map(q => (
                      <Badge
                        key={q}
                        variant="outline"
                        className="cursor-pointer hover:bg-primary/10 text-[10px]"
                        onClick={() => { setInput(q); }}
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
                      <div className="prose prose-xs dark:prose-invert max-w-none">
                        <ReactMarkdown>{msg.content || '...'}</ReactMarkdown>
                      </div>
                    ) : msg.content}
                  </div>
                  {msg.role === 'assistant' && msg.content && (
                    <Button variant="ghost" size="icon" className="h-5 w-5 ml-1" onClick={() => speakText(msg.content)}>
                      <Volume2 className="h-3 w-3" />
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
                <div className="flex justify-end">
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => speakText(summary)}>
                    <Volume2 className="h-3 w-3 mr-1" /> Read
                  </Button>
                </div>
                <div className="prose prose-xs dark:prose-invert max-w-none text-xs">
                  <ReactMarkdown>{summary}</ReactMarkdown>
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
                {quiz.map((q: any, i: number) => (
                  <div key={i} className="border rounded-lg p-2 space-y-1">
                    <p className="text-xs font-medium">Q{i + 1}: {q.question}</p>
                    {q.type === 'mcq' && q.options?.map((opt: string, j: number) => (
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
                <Button
                  size="sm"
                  className="w-full h-7 text-xs"
                  onClick={() => setShowAnswers(!showAnswers)}
                >
                  {showAnswers ? 'Hide Answers' : 'Check Answers'}
                </Button>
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
