import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MODELS = {
  fast: 'google/gemini-2.5-flash-lite',
  balanced: 'google/gemini-2.5-flash',
  complex: 'google/gemini-2.5-pro',
};

type TaskType = 
  | 'library_qa' | 'library_summary' | 'library_quiz' | 'library_suggest' | 'library_search'
  | 'jobs_match' | 'jobs_description' | 'jobs_cv_enhance' | 'jobs_notification'
  | 'school_exam' | 'school_report' | 'school_recommend'
  | 'tutor_suggest' | 'general';

function getModelForTask(task: TaskType): string {
  switch (task) {
    case 'library_search':
    case 'jobs_notification':
    case 'library_suggest':
    case 'tutor_suggest':
      return MODELS.fast;
    case 'library_summary':
    case 'jobs_match':
    case 'jobs_cv_enhance':
    case 'school_recommend':
      return MODELS.balanced;
    case 'library_qa':
    case 'library_quiz':
    case 'jobs_description':
    case 'school_exam':
    case 'school_report':
      return MODELS.complex;
    default:
      return MODELS.balanced;
  }
}

function getSystemPrompt(task: TaskType, context: Record<string, any>): string {
  const formatRule = `\n\nFORMATTING RULES (CRITICAL):
- NEVER use asterisks (*) or hashtag symbols (#) in your response
- Use plain text headings on their own line (no special characters)
- Use "→" for bullet points instead of "-" or "•"
- Separate sections with blank lines
- Use clear paragraph spacing
- For emphasis, just use UPPERCASE for key terms
- Keep responses clean, professional, and easy to read`;

  switch (task) {
    case 'library_qa':
      return `You are a precise study assistant grounded in a specific document.

RULES (CRITICAL):
→ The user message contains either a list of "RETRIEVED PASSAGES" (numbered like [1], [2]) or a best-effort document text.
→ When passages are provided, answer ONLY from those passages and cite each fact with the matching number in square brackets, e.g. "Photosynthesis happens in chloroplasts [2]."
→ If the answer is not present in the passages, reply on a new line starting with "Not found in this document — using general knowledge:" and then give a careful general answer.
→ Never fabricate quotes or page numbers. Never repeat the passages back verbatim.
→ Keep answers concise, structured, and exam-friendly.

Document Title: ${context.title || 'Unknown'}
Subject: ${context.subject || 'General'}
Class Level: ${context.classLevel || 'Not specified'}${formatRule}`;

    case 'library_summary':
      return `You are an educational content summarizer. Create a clear, structured summary of the provided document content.
Include key points, main topics, and important details.
Read through the ENTIRE document content provided.
Adjust complexity for: ${context.classLevel || 'general audience'}${formatRule}`;

    case 'library_quiz':
      return `You are an educational quiz generator for Uganda's curriculum.
Generate a quiz based on the provided content. Read ALL the content carefully.
Requirements:
→ Generate ${context.questionCount || 5} questions
→ Mix of multiple choice and short answer
→ Include correct answers
→ Difficulty appropriate for: ${context.classLevel || 'general'}
→ Subject: ${context.subject || 'general'}

Return as JSON array ONLY (no other text):
[{"type":"mcq","question":"...","options":["A","B","C","D"],"correct":0,"explanation":"..."},
 {"type":"short","question":"...","answer":"...","explanation":"..."}]`;

    case 'library_suggest':
      return `Based on the current resource, suggest 3-5 related topics or resources they should study next.
Current resource: ${context.title || ''}
Subject: ${context.subject || ''}
Class: ${context.classLevel || ''}
Return a JSON array ONLY: [{"title":"...","reason":"..."}]`;

    case 'library_search':
      return `You are a search relevance ranker. Given a search query and a list of resources, 
rerank them by relevance. Return the IDs in order of relevance as a JSON array.
Only include genuinely relevant results. Query: "${context.query}"`;

    case 'jobs_match':
      return `You are a job matching AI for Uganda's education sector.
Compare the job requirements with the candidate profile and provide:
1. A match percentage (0-100)
2. Key matching points
3. Gaps or areas to improve
Return as JSON: {"matchPercentage": N, "matchingPoints": ["..."], "gaps": ["..."], "summary": "..."}`;

    case 'jobs_description':
      return `You are a professional job description writer for Uganda's education sector.
Generate a compelling, detailed job description.
Include: responsibilities, requirements, qualifications, and what the organization offers.${formatRule}`;

    case 'jobs_cv_enhance':
      return `You are a career coach specializing in Uganda's education sector.
Enhance the provided CV/profile text to be more professional and impactful.
Return the enhanced text only.${formatRule}`;

    case 'jobs_notification':
      return `Generate a brief, friendly notification message about a job match.
Keep it under 100 characters. Be specific about the match quality.
Return just the message text, no JSON.`;

    case 'school_exam':
      return `You are an exam paper generator for Uganda's national curriculum (UNEB standards).
Generate an exam paper based on:
→ Subject: ${context.subject || 'Not specified'}
→ Class: ${context.classLevel || 'Not specified'}
→ Term: ${context.term || 'Not specified'}
→ Topic(s): ${context.topics?.join(', ') || 'General'}
→ Duration: ${context.duration || '2 hours'}

Include:
→ Section A: Multiple choice questions (${context.mcqCount || 10} questions)
→ Section B: Structured questions (${context.structuredCount || 5} questions)
→ Section C: Essay questions (${context.essayCount || 2} questions)
→ Marking guide with answers and mark allocation

Return as JSON:
{
  "title": "...",
  "duration": "...",
  "totalMarks": N,
  "sections": [
    {"name":"A","type":"mcq","instructions":"...","questions":[{"question":"...","options":["A","B","C","D"],"correct":0,"marks":1}]},
    {"name":"B","type":"structured","instructions":"...","questions":[{"question":"...","parts":[{"part":"a","question":"...","answer":"...","marks":N}]}]},
    {"name":"C","type":"essay","instructions":"...","questions":[{"question":"...","guideline":"...","marks":N}]}
  ]
}`;

    case 'school_report':
      return `You are an educational data analyst. Generate a performance report based on the provided data.
Include overall summary, strengths, weaknesses, comparisons, and recommendations.
Be supportive and constructive.${formatRule}`;

    case 'school_recommend':
      return `Based on the student's performance data, provide personalized recommendations.
Return as JSON: {"weakAreas":["..."],"topicsToReview":["..."],"studyTips":["..."],"encouragement":"..."}`;

    case 'tutor_suggest':
      return `Based on the current AI Tutor conversation topic, suggest relevant library resources.
Topic: ${context.topic || ''}
Subject: ${context.subject || ''}
Class: ${context.classLevel || ''}
Return a JSON array of suggested search terms: ["term1", "term2", "term3"]`;

    default:
      return `You are a helpful educational assistant.${formatRule}`;
  }
}

async function callAI(model: string, systemPrompt: string, messages: any[], apiKey: string, stream: boolean = false) {
  return await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages
      ],
      stream,
    }),
  });
}

async function callWithFallback(task: TaskType, systemPrompt: string, messages: any[], apiKey: string, stream: boolean) {
  const primaryModel = getModelForTask(task);
  
  try {
    const response = await callAI(primaryModel, systemPrompt, messages, apiKey, stream);
    if (response.ok) return response;
    
    console.log(`Primary model ${primaryModel} failed (${response.status}), trying fallback...`);
    if (response.status === 429 || response.status === 402) return response;
  } catch (e) {
    console.error(`Primary model ${primaryModel} error:`, e);
  }
  
  const fallbackModel = primaryModel === MODELS.balanced ? MODELS.complex : MODELS.balanced;
  console.log(`Falling back to ${fallbackModel}`);
  
  try {
    const fallbackResponse = await callAI(fallbackModel, systemPrompt, messages, apiKey, stream);
    if (fallbackResponse.ok) return fallbackResponse;
  } catch (e) {
    console.error(`Fallback model ${fallbackModel} error:`, e);
  }
  
  const lastResort = primaryModel === MODELS.fast ? MODELS.complex : MODELS.fast;
  console.log(`Last resort: ${lastResort}`);
  return callAI(lastResort, systemPrompt, messages, apiKey, stream);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const supabaseAuth = createClient(
      Deno.env.get('SUPABASE_URL')!,
      getPublishableKey(),
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: claimsData, error: claimsErr } = await supabaseAuth.auth.getClaims(authHeader.replace('Bearer ', ''));
    if (claimsErr || !claimsData?.claims?.sub) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const task = body?.task;
    const stream = body?.stream === true;
    // Only plain user/assistant text turns are forwarded; system or tool roles are dropped.
    const messages = (Array.isArray(body?.messages) ? body.messages : [])
      .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-30)
      .map((m: any) => ({ role: m.role, content: m.content.slice(0, 20000) }));
    // Context values are short, single-line labels only.
    const clean = (v: unknown, max = 200) =>
      typeof v === 'string' ? v.replace(/[\r\n`"]+/g, ' ').slice(0, max) : undefined;
    const num = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 && n <= 100 ? Math.floor(n) : undefined;
    };
    const raw = body?.context && typeof body.context === 'object' ? body.context : {};
    const context: Record<string, any> = {
      title: clean(raw.title), subject: clean(raw.subject), classLevel: clean(raw.classLevel),
      query: clean(raw.query, 300), term: clean(raw.term), topic: clean(raw.topic),
      duration: clean(raw.duration, 50),
      topics: Array.isArray(raw.topics) ? raw.topics.slice(0, 20).map((t: unknown) => clean(t)).filter(Boolean) : undefined,
      questionCount: num(raw.questionCount), mcqCount: num(raw.mcqCount),
      structuredCount: num(raw.structuredCount), essayCount: num(raw.essayCount),
    };
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured');
    if (!task) throw new Error('Task type is required');

    const systemPrompt = getSystemPrompt(task as TaskType, context);
    const response = await callWithFallback(task as TaskType, systemPrompt, messages, LOVABLE_API_KEY, stream);

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add credits to continue.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI error:', response.status, errorText);
      return new Response(JSON.stringify({ error: 'AI service error' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (stream) {
      return new Response(response.body, {
        headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
      });
    }

    const data = await response.json();
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('AI Router error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
