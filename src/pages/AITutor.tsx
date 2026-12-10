import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import Seo from "@/components/seo/Seo";
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAITutor } from '@/hooks/useAITutor';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { 
  Send, 
  Bot, 
  User, 
  Menu, 
  Plus, 
  Trash2, 
  Bookmark, 
  BookmarkCheck,
  RefreshCw,
  Sparkles,
  Image,
  FileText,
  Download,
  GraduationCap,
  BookOpen,
  Loader2,
  X,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Trash
} from 'lucide-react';
import Navigation from '@/components/Navigation';
import { UserMenu } from '@/components/UserMenu';
import NotificationBell from '@/components/NotificationBell';
import LoadingScreen from "@/components/LoadingScreen";

const LEVELS = ['Nursery', 'Primary', 'Secondary'];
const CLASSES: Record<string, string[]> = {
  'Nursery': ['Baby Class', 'Middle Class', 'Top Class'],
  'Primary': ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6', 'Primary 7'],
  'Secondary': ['Senior 1', 'Senior 2', 'Senior 3', 'Senior 4', 'Senior 5', 'Senior 6']
};
const SUBJECTS = [
  'Mathematics', 'English', 'Science', 'SST', 'Biology', 'Chemistry', 
  'Physics', 'Geography', 'History', 'ICT', 'Entrepreneurship', 'Religious Education'
];

const AITutor = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [mode, setMode] = useState<'learner' | 'teacher'>('learner');
  const [level, setLevel] = useState<string>('');
  const [classLevel, setClassLevel] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [inputMessage, setInputMessage] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [imagePrompt, setImagePrompt] = useState('');
  const [showImageDialog, setShowImageDialog] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<{ url: string; description: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    sessions,
    currentSessionId,
    isLoading,
    isGeneratingImage,
    isRecording,
    isTranscribing,
    isSpeaking,
    loadSessions,
    loadSessionMessages,
    sendMessage,
    generateImage,
    bookmarkMessage,
    toggleCollapseMessage,
    deleteMessage,
    deleteSession,
    deleteAllHistory,
    startNewChat,
    startRecording,
    stopRecording,
    speakText,
    stopSpeaking
  } = useAITutor();

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please login to use AI Tutor');
        navigate('/auth');
        return;
      }
      setUser(session.user);
      loadSessions();
    };
    checkAuth();
  }, [navigate, loadSessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!inputMessage.trim() || isLoading) return;
    sendMessage(inputMessage, level, classLevel, subject, mode);
    setInputMessage('');
  };

  const handleAction = (action: string) => {
    if (isLoading || messages.length === 0) return;
    sendMessage('', level, classLevel, subject, mode, action);
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    const result = await generateImage(imagePrompt, subject, classLevel);
    if (result?.imageUrl) {
      setGeneratedImage({ url: result.imageUrl, description: result.description });
    }
  };

  const handleVoiceRecord = async () => {
    if (isRecording) {
      const text = await stopRecording();
      if (text) {
        setInputMessage(text);
      }
    } else {
      await startRecording();
    }
  };

  const downloadImage = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
  };

  if (!user) {
    return (
      <LoadingScreen />
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Seo noindex title="AI Tutor" description="Personalised AI study assistant for SOMA KONNECT learners." path="/ai-tutor" />
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="p-4 border-b">
                  <SheetTitle>Chat History</SheetTitle>
                </SheetHeader>
                <div className="p-2 flex flex-col h-[calc(100vh-80px)]">
                  <Button onClick={() => { startNewChat(); setSidebarOpen(false); }} className="w-full mb-2" variant="outline">
                    <Plus className="h-4 w-4 mr-2" /> New Chat
                  </Button>
                  <ScrollArea className="flex-1">
                    {sessions.map(session => (
                      <div 
                        key={session.id}
                        className={`p-3 rounded-lg cursor-pointer mb-1 flex items-center justify-between group hover:bg-muted ${currentSessionId === session.id ? 'bg-muted' : ''}`}
                        onClick={() => { loadSessionMessages(session.id); setSidebarOpen(false); }}
                      >
                        <span className="truncate text-sm flex-1">{session.title}</span>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 opacity-0 group-hover:opacity-100"
                          onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </ScrollArea>
                  {sessions.length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm" className="w-full mt-2 text-destructive hover:text-destructive">
                          <Trash2 className="h-4 w-4 mr-2" /> Delete All History
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete all chat history?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently delete all your conversations. This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={deleteAllHistory} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Delete All
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </SheetContent>
            </Sheet>
            <ShellSidebarToggle />
            <Bot className="h-6 w-6 text-primary" />
            <h1 className="font-bold text-lg">AI Tutor</h1>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <NotificationBell />
            <UserMenu />
          </div>
          <ShellHeaderActions className="hidden lg:flex" />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-64 border-r border-border bg-muted/30">
          <div className="p-3 border-b">
            <Button onClick={startNewChat} className="w-full" variant="outline">
              <Plus className="h-4 w-4 mr-2" /> New Chat
            </Button>
          </div>
          <ScrollArea className="flex-1 p-2">
            {sessions.map(session => (
              <div 
                key={session.id}
                className={`p-3 rounded-lg cursor-pointer mb-1 flex items-center justify-between group hover:bg-muted ${currentSessionId === session.id ? 'bg-muted' : ''}`}
                onClick={() => loadSessionMessages(session.id)}
              >
                <span className="truncate text-sm flex-1">{session.title}</span>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 opacity-0 group-hover:opacity-100"
                  onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </ScrollArea>
          {sessions.length > 0 && (
            <div className="p-2 border-t">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="w-full text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4 mr-2" /> Delete All History
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete all chat history?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete all your conversations. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={deleteAllHistory} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                      Delete All
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Context Bar */}
          <div className="p-3 border-b border-border bg-muted/20">
            <div className="flex flex-wrap gap-2 items-center">
              <Tabs value={mode} onValueChange={(v) => setMode(v as 'learner' | 'teacher')} className="w-auto">
                <TabsList className="h-8">
                  <TabsTrigger value="learner" className="text-xs px-3 h-7">
                    <GraduationCap className="h-3 w-3 mr-1" /> Learner
                  </TabsTrigger>
                  <TabsTrigger value="teacher" className="text-xs px-3 h-7">
                    <BookOpen className="h-3 w-3 mr-1" /> Teacher
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              
              <Select value={level} onValueChange={(v) => { setLevel(v); setClassLevel(''); }}>
                <SelectTrigger className="w-28 h-8 text-xs">
                  <SelectValue placeholder="Level" />
                </SelectTrigger>
                <SelectContent>
                  {LEVELS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                </SelectContent>
              </Select>

              {level && (
                <Select value={classLevel} onValueChange={setClassLevel}>
                  <SelectTrigger className="w-28 h-8 text-xs">
                    <SelectValue placeholder="Class" />
                  </SelectTrigger>
                  <SelectContent>
                    {CLASSES[level]?.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}

              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue placeholder="Subject" />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>

              <Button 
                variant="outline" 
                size="sm" 
                className="h-8 text-xs"
                onClick={() => setShowImageDialog(true)}
              >
                <Image className="h-3 w-3 mr-1" /> Generate Diagram
              </Button>
            </div>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 p-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <Bot className="h-16 w-16 text-primary/40 mb-4" />
                <h2 className="text-xl font-semibold mb-2">Welcome to SOMA AI Tutor</h2>
                <p className="text-muted-foreground text-sm max-w-md mb-6">
                  I'm your educational assistant. Ask me anything about your subjects and I'll help you understand.
                </p>
                <div className="grid grid-cols-2 gap-2 max-w-sm">
                  <Card className="p-3 cursor-pointer hover:bg-muted text-left" onClick={() => setInputMessage("Explain photosynthesis with a diagram")}>
                    <p className="text-xs font-medium">🌱 Explain photosynthesis</p>
                  </Card>
                  <Card className="p-3 cursor-pointer hover:bg-muted text-left" onClick={() => setInputMessage("Solve this equation: 2x + 5 = 15")}>
                    <p className="text-xs font-medium">🔢 Solve 2x + 5 = 15</p>
                  </Card>
                  <Card className="p-3 cursor-pointer hover:bg-muted text-left" onClick={() => setInputMessage("Create a lesson plan for teaching fractions")}>
                    <p className="text-xs font-medium">📚 Lesson plan: Fractions</p>
                  </Card>
                  <Card className="p-3 cursor-pointer hover:bg-muted text-left" onClick={() => setInputMessage("Generate 5 exam questions on the water cycle")}>
                    <p className="text-xs font-medium">📝 Water cycle questions</p>
                  </Card>
                </div>
              </div>
            ) : (
              <div className="space-y-4 max-w-3xl mx-auto">
                {messages.map((message) => (
                  <div 
                    key={message.id}
                    className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {message.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Bot className="h-4 w-4 text-primary" />
                      </div>
                    )}
                    <div className={`max-w-[85%] ${message.role === 'user' ? 'order-1' : ''}`}>
                      <div className={`rounded-2xl px-4 py-2 ${
                        message.role === 'user' 
                          ? 'bg-primary text-primary-foreground' 
                          : 'bg-muted'
                      }`}>
                        {message.isCollapsed ? (
                          <p className="text-sm text-muted-foreground italic">Answer hidden</p>
                        ) : (
                          <>
                            <div className="text-sm">
                              {message.role === 'assistant' ? (
                                (message.content || (isLoading ? '...' : '')).split('\n').map((line, idx) => {
                                  const trimmed = line.trim();
                                  if (!trimmed) return <br key={idx} />;
                                  // Clean asterisks and hashtags
                                  const clean = trimmed
                                    .replace(/#{1,6}\s*/g, '')
                                    .replace(/\*\*([^*]+)\*\*/g, '$1')
                                    .replace(/\*([^*]+)\*/g, '$1');
                                  if (clean.length < 60 && clean === clean.toUpperCase() && clean.length > 3) {
                                    return <p key={idx} className="font-bold mt-2 mb-1">{clean}</p>;
                                  }
                                  if (clean.startsWith('→ ') || clean.startsWith('- ') || clean.startsWith('• ')) {
                                    return <p key={idx} className="ml-3 my-0.5">{clean}</p>;
                                  }
                                  return <p key={idx} className="my-0.5">{clean}</p>;
                                })
                              ) : (
                                <span>{message.content}</span>
                              )}
                            </div>
                            {message.imageUrl && (
                              <div className="mt-2">
                                <img 
                                  src={message.imageUrl} 
                                  alt="Generated diagram" 
                                  className="rounded-lg max-w-full cursor-pointer"
                                  onClick={() => setFullscreenImage(message.imageUrl!)}
                                />
                              </div>
                            )}
                          </>
                        )}
                      </div>
                      {message.role === 'assistant' && message.content && (
                        <div className="flex gap-1 mt-1 flex-wrap">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => bookmarkMessage(message.id)}
                            title="Bookmark"
                          >
                            {message.isBookmarked ? (
                              <BookmarkCheck className="h-3 w-3 text-primary" />
                            ) : (
                              <Bookmark className="h-3 w-3" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => toggleCollapseMessage(message.id)}
                            title={message.isCollapsed ? "Show answer" : "Hide answer"}
                          >
                            {message.isCollapsed ? (
                              <ChevronDown className="h-3 w-3" />
                            ) : (
                              <ChevronUp className="h-3 w-3" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => isSpeaking ? stopSpeaking() : speakText(message.content)}
                            title={isSpeaking ? "Stop speaking" : "Listen to answer"}
                          >
                            {isSpeaking ? (
                              <VolumeX className="h-3 w-3 text-primary" />
                            ) : (
                              <Volume2 className="h-3 w-3" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-destructive hover:text-destructive"
                            onClick={() => deleteMessage(message.id)}
                            title="Delete message"
                          >
                            <Trash className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                    {message.role === 'user' && (
                      <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                        <User className="h-4 w-4 text-primary-foreground" />
                      </div>
                    )}
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </ScrollArea>

          {/* Action Buttons */}
          {messages.length > 0 && !isLoading && (
            <div className="px-4 pb-2 flex flex-wrap gap-2 justify-center">
              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => handleAction('explain_again')}>
                <RefreshCw className="h-3 w-3 mr-1" /> Explain Again
              </Button>
              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => handleAction('simplify')}>
                <Sparkles className="h-3 w-3 mr-1" /> Simplify
              </Button>
              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => handleAction('add_diagram')}>
                <Image className="h-3 w-3 mr-1" /> Add Diagram
              </Button>
              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => handleAction('generate_example')}>
                <FileText className="h-3 w-3 mr-1" /> More Examples
              </Button>
            </div>
          )}

          {/* Input */}
          <div className="p-4 border-t border-border bg-background pb-[calc(1rem+5.5rem+env(safe-area-inset-bottom))] md:pb-4">
            <div className="flex gap-2 max-w-3xl mx-auto items-end">
              <Textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder={isTranscribing ? "Transcribing..." : mode === 'teacher' ? "Ask for lesson plans, exam questions, marking guides..." : "Ask any question about your subjects..."}
                className="min-h-[44px] max-h-32 resize-none flex-1"
                disabled={isTranscribing}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />
              <Button
                variant={isRecording ? "destructive" : "outline"}
                size="icon"
                className="shrink-0 h-11 w-11"
                onClick={handleVoiceRecord}
                disabled={isLoading || isTranscribing}
                title={isRecording ? "Stop recording" : "Start voice input"}
              >
                {isTranscribing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isRecording ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </Button>
              <Button 
                onClick={handleSend} 
                disabled={isLoading || !inputMessage.trim() || isRecording} 
                className="shrink-0 h-11"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
            {isRecording && (
              <p className="text-center text-xs text-destructive mt-2 animate-pulse">
                Recording... Tap mic to stop
              </p>
            )}
          </div>
        </main>
      </div>

      {/* Image Generation Dialog */}
      <Dialog open={showImageDialog} onOpenChange={setShowImageDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Image className="h-5 w-5" /> Generate Educational Diagram
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              placeholder="Describe the diagram you need, e.g., 'Human digestive system with labels' or 'Water cycle diagram'"
              className="min-h-[100px]"
            />
            <Button 
              onClick={handleGenerateImage} 
              disabled={isGeneratingImage || !imagePrompt.trim()}
              className="w-full"
            >
              {isGeneratingImage ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Generating...</>
              ) : (
                <><Sparkles className="h-4 w-4 mr-2" /> Generate Diagram</>
              )}
            </Button>
            {generatedImage && (
              <div className="space-y-2">
                <img 
                  src={generatedImage.url} 
                  alt="Generated diagram" 
                  className="rounded-lg w-full cursor-pointer"
                  onClick={() => setFullscreenImage(generatedImage.url)}
                />
                <p className="text-xs text-muted-foreground">{generatedImage.description}</p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full"
                  onClick={() => downloadImage(generatedImage.url, 'diagram.png')}
                >
                  <Download className="h-4 w-4 mr-2" /> Download
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Fullscreen Image */}
      <Dialog open={!!fullscreenImage} onOpenChange={() => setFullscreenImage(null)}>
        <DialogContent className="max-w-4xl p-0 bg-black/90">
          <div className="relative">
            <Button 
              variant="ghost" 
              size="icon" 
              className="absolute top-2 right-2 text-white hover:bg-white/20"
              onClick={() => setFullscreenImage(null)}
            >
              <X className="h-6 w-6" />
            </Button>
            {fullscreenImage && (
              <img src={fullscreenImage} alt="Fullscreen" className="w-full h-auto" />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Navigation />
    </div>
  );
};

export default AITutor;
