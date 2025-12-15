import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  hasImage?: boolean;
  imageUrl?: string;
  isBookmarked?: boolean;
  isCollapsed?: boolean;
  createdAt: Date;
}

interface Session {
  id: string;
  title: string;
  level?: string;
  classLevel?: string;
  subject?: string;
  mode: 'learner' | 'teacher';
  createdAt: Date;
}

export const useAITutor = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const loadSessions = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('ai_tutor_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (!error && data) {
      setSessions(data.map(s => ({
        id: s.id,
        title: s.title,
        level: s.level || undefined,
        classLevel: s.class_level || undefined,
        subject: s.subject || undefined,
        mode: (s.mode as 'learner' | 'teacher') || 'learner',
        createdAt: new Date(s.created_at)
      })));
    }
  }, []);

  const loadSessionMessages = useCallback(async (sessionId: string) => {
    const { data, error } = await supabase
      .from('ai_tutor_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (!error && data) {
      setMessages(data.map(m => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        hasImage: m.has_image || false,
        imageUrl: m.image_url || undefined,
        isBookmarked: m.is_bookmarked || false,
        isCollapsed: false,
        createdAt: new Date(m.created_at)
      })));
      setCurrentSessionId(sessionId);
    }
  }, []);

  const createSession = useCallback(async (level?: string, classLevel?: string, subject?: string, mode: 'learner' | 'teacher' = 'learner') => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Please login to use AI Tutor');
      return null;
    }

    const { data, error } = await supabase
      .from('ai_tutor_sessions')
      .insert({
        user_id: user.id,
        title: 'New Chat',
        level,
        class_level: classLevel,
        subject,
        mode
      })
      .select()
      .single();

    if (error) {
      toast.error('Failed to create session');
      return null;
    }

    const session: Session = {
      id: data.id,
      title: data.title,
      level: data.level || undefined,
      classLevel: data.class_level || undefined,
      subject: data.subject || undefined,
      mode: (data.mode as 'learner' | 'teacher') || 'learner',
      createdAt: new Date(data.created_at)
    };

    setSessions(prev => [session, ...prev]);
    setCurrentSessionId(data.id);
    setMessages([]);
    return data.id;
  }, []);

  const sendMessage = useCallback(async (
    content: string,
    level?: string,
    classLevel?: string,
    subject?: string,
    mode: 'learner' | 'teacher' = 'learner',
    action?: string
  ) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Please login to use AI Tutor');
      return;
    }

    let sessionId = currentSessionId;
    if (!sessionId) {
      sessionId = await createSession(level, classLevel, subject, mode);
      if (!sessionId) return;
    }

    // Add user message
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      createdAt: new Date()
    };
    setMessages(prev => [...prev, userMessage]);

    // Save user message to DB
    await supabase.from('ai_tutor_messages').insert({
      session_id: sessionId,
      user_id: user.id,
      role: 'user',
      content
    });

    // Update session title if first message
    if (messages.length === 0) {
      const title = content.substring(0, 50) + (content.length > 50 ? '...' : '');
      await supabase.from('ai_tutor_sessions')
        .update({ title, updated_at: new Date().toISOString() })
        .eq('id', sessionId);
      setSessions(prev => prev.map(s => s.id === sessionId ? { ...s, title } : s));
    }

    setIsLoading(true);
    let assistantContent = '';
    const assistantId = crypto.randomUUID();

    try {
      const response = await fetch(`https://ektkqvtsneldsgwuoapm.supabase.co/functions/v1/ai-tutor`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrdGtxdnRzbmVsZHNnd3VvYXBtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg4MzM5OTgsImV4cCI6MjA3NDQwOTk5OH0.01uTygK-G8pQ-oVTXBWIWbCDziKJaYb_81mHR19Rm-A`
        },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({ role: m.role, content: m.content })),
          mode,
          level,
          classLevel,
          subject,
          action
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get response');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      
      setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: '', createdAt: new Date() }]);

      if (reader) {
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          
          let newlineIndex;
          while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
            let line = buffer.slice(0, newlineIndex);
            buffer = buffer.slice(newlineIndex + 1);

            if (line.endsWith('\r')) line = line.slice(0, -1);
            if (line.startsWith(':') || line.trim() === '') continue;
            if (!line.startsWith('data: ')) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === '[DONE]') break;

            try {
              const parsed = JSON.parse(jsonStr);
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                assistantContent += delta;
                setMessages(prev => prev.map(m => 
                  m.id === assistantId ? { ...m, content: assistantContent } : m
                ));
              }
            } catch {
              buffer = line + '\n' + buffer;
              break;
            }
          }
        }
      }

      // Save assistant message to DB
      await supabase.from('ai_tutor_messages').insert({
        session_id: sessionId,
        user_id: user.id,
        role: 'assistant',
        content: assistantContent
      });

      // Update session timestamp
      await supabase.from('ai_tutor_sessions')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', sessionId);

    } catch (error) {
      console.error('AI Tutor error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to get response');
      setMessages(prev => prev.filter(m => m.id !== assistantId));
    } finally {
      setIsLoading(false);
    }
  }, [currentSessionId, messages, createSession]);

  const generateImage = useCallback(async (prompt: string, subject?: string, classLevel?: string) => {
    setIsGeneratingImage(true);
    try {
      const response = await fetch(`https://ektkqvtsneldsgwuoapm.supabase.co/functions/v1/ai-tutor-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrdGtxdnRzbmVsZHNnd3VvYXBtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg4MzM5OTgsImV4cCI6MjA3NDQwOTk5OH0.01uTygK-G8pQ-oVTXBWIWbCDziKJaYb_81mHR19Rm-A`
        },
        body: JSON.stringify({ prompt, subject, classLevel })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate image');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Image generation error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to generate image');
      return null;
    } finally {
      setIsGeneratingImage(false);
    }
  }, []);

  // Voice recording functions
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
      toast.error('Failed to access microphone');
    }
  }, []);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current) {
        resolve(null);
        return;
      }

      mediaRecorderRef.current.onstop = async () => {
        setIsRecording(false);
        setIsTranscribing(true);

        try {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const reader = new FileReader();
          
          reader.onloadend = async () => {
            const base64 = (reader.result as string).split(',')[1];
            
            try {
              const response = await fetch(`https://ektkqvtsneldsgwuoapm.supabase.co/functions/v1/ai-tutor-stt`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrdGtxdnRzbmVsZHNnd3VvYXBtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg4MzM5OTgsImV4cCI6MjA3NDQwOTk5OH0.01uTygK-G8pQ-oVTXBWIWbCDziKJaYb_81mHR19Rm-A`
                },
                body: JSON.stringify({ audio: base64 })
              });

              if (!response.ok) {
                throw new Error('Failed to transcribe audio');
              }

              const data = await response.json();
              resolve(data.text || null);
            } catch (error) {
              console.error('Transcription error:', error);
              toast.error('Failed to transcribe audio');
              resolve(null);
            } finally {
              setIsTranscribing(false);
            }
          };

          reader.readAsDataURL(audioBlob);
        } catch (error) {
          console.error('Error processing audio:', error);
          setIsTranscribing(false);
          resolve(null);
        }

        // Stop all tracks
        mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.stop();
    });
  }, []);

  // Text to speech function
  const speakText = useCallback(async (text: string) => {
    if (isSpeaking) {
      audioRef.current?.pause();
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);
    try {
      const response = await fetch(`https://ektkqvtsneldsgwuoapm.supabase.co/functions/v1/ai-tutor-tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrdGtxdnRzbmVsZHNnd3VvYXBtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg4MzM5OTgsImV4cCI6MjA3NDQwOTk5OH0.01uTygK-G8pQ-oVTXBWIWbCDziKJaYb_81mHR19Rm-A`
        },
        body: JSON.stringify({ text, voice: 'alloy' })
      });

      if (!response.ok) {
        throw new Error('Failed to generate speech');
      }

      const data = await response.json();
      const audioBlob = new Blob(
        [Uint8Array.from(atob(data.audioContent), c => c.charCodeAt(0))],
        { type: 'audio/mp3' }
      );
      const audioUrl = URL.createObjectURL(audioBlob);
      
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play();
    } catch (error) {
      console.error('TTS error:', error);
      toast.error('Failed to play audio');
      setIsSpeaking(false);
    }
  }, [isSpeaking]);

  const stopSpeaking = useCallback(() => {
    audioRef.current?.pause();
    setIsSpeaking(false);
  }, []);

  const bookmarkMessage = useCallback(async (messageId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const message = messages.find(m => m.id === messageId);
    if (!message) return;

    const { error } = await supabase
      .from('ai_tutor_messages')
      .update({ is_bookmarked: !message.isBookmarked })
      .eq('id', messageId);

    if (!error) {
      setMessages(prev => prev.map(m => 
        m.id === messageId ? { ...m, isBookmarked: !m.isBookmarked } : m
      ));
      toast.success(message.isBookmarked ? 'Bookmark removed' : 'Answer bookmarked');
    }
  }, [messages]);

  const toggleCollapseMessage = useCallback((messageId: string) => {
    setMessages(prev => prev.map(m => 
      m.id === messageId ? { ...m, isCollapsed: !m.isCollapsed } : m
    ));
  }, []);

  const deleteMessage = useCallback(async (messageId: string) => {
    const { error } = await supabase
      .from('ai_tutor_messages')
      .delete()
      .eq('id', messageId);

    if (!error) {
      setMessages(prev => prev.filter(m => m.id !== messageId));
      toast.success('Message deleted');
    }
  }, []);

  const deleteSession = useCallback(async (sessionId: string) => {
    const { error } = await supabase
      .from('ai_tutor_sessions')
      .delete()
      .eq('id', sessionId);

    if (!error) {
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (currentSessionId === sessionId) {
        setCurrentSessionId(null);
        setMessages([]);
      }
      toast.success('Chat deleted');
    }
  }, [currentSessionId]);

  const deleteAllHistory = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('ai_tutor_sessions')
      .delete()
      .eq('user_id', user.id);

    if (!error) {
      setSessions([]);
      setCurrentSessionId(null);
      setMessages([]);
      toast.success('All chat history deleted');
    }
  }, []);

  const startNewChat = useCallback(() => {
    setCurrentSessionId(null);
    setMessages([]);
  }, []);

  return {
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
    createSession,
    sendMessage,
    generateImage,
    bookmarkMessage,
    toggleCollapseMessage,
    deleteMessage,
    deleteSession,
    deleteAllHistory,
    startNewChat,
    setCurrentSessionId,
    startRecording,
    stopRecording,
    speakText,
    stopSpeaking
  };
};
