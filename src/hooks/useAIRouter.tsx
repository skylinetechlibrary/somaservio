import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

const AI_ROUTER_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-router`;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export type AITask =
  | 'library_qa'
  | 'library_summary'
  | 'library_quiz'
  | 'library_suggest'
  | 'library_search'
  | 'jobs_match'
  | 'jobs_description'
  | 'jobs_cv_enhance'
  | 'jobs_notification'
  | 'school_exam'
  | 'school_report'
  | 'school_recommend'
  | 'tutor_suggest'
  | 'general';

interface AIRouterOptions {
  task: AITask;
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[];
  context?: Record<string, any>;
  stream?: boolean;
  onDelta?: (text: string) => void;
  onDone?: () => void;
}

// Simple in-memory cache
const responseCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCacheKey(task: string, messages: any[], context: any): string {
  return JSON.stringify({ task, messages: messages.slice(-3), context });
}

export function useAIRouter() {
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const callAI = useCallback(async ({
    task,
    messages,
    context = {},
    stream = false,
    onDelta,
    onDone,
  }: AIRouterOptions): Promise<string | null> => {
    // Check cache for non-streaming requests
    if (!stream) {
      const cacheKey = getCacheKey(task, messages, context);
      const cached = responseCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.data;
      }
    }

    setIsLoading(true);
    abortRef.current = new AbortController();

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const accessToken = session?.access_token;
      if (!accessToken) {
        toast.error('Please sign in to use AI features.');
        return null;
      }

      const response = await fetch(AI_ROUTER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
          'apikey': ANON_KEY,
        },
        body: JSON.stringify({ task, messages, context, stream }),
        signal: abortRef.current.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.error || 'AI service error';
        
        if (response.status === 429) {
          toast.error('AI rate limit reached. Please wait a moment.');
        } else if (response.status === 402) {
          toast.error('AI credits exhausted. Please add credits.');
        } else {
          toast.error(errorMsg);
        }
        return null;
      }

      if (stream && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          let newlineIndex: number;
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
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                fullText += content;
                onDelta?.(content);
              }
            } catch {
              buffer = line + '\n' + buffer;
              break;
            }
          }
        }

        onDone?.();
        return fullText;
      } else {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || JSON.stringify(data);
        
        // Cache the result
        const cacheKey = getCacheKey(task, messages, context);
        responseCache.set(cacheKey, { data: content, timestamp: Date.now() });
        
        return content;
      }
    } catch (error: any) {
      if (error.name === 'AbortError') return null;
      console.error('AI Router error:', error);
      toast.error('Failed to get AI response');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearCache = useCallback(() => {
    responseCache.clear();
  }, []);

  return { callAI, isLoading, cancel, clearCache };
}
