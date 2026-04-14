import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Model selection based on task complexity
const MODELS = {
  fast: 'google/gemini-2.5-flash-lite',      // Lightweight tasks: reranking, formatting
  balanced: 'google/gemini-2.5-flash',        // Medium tasks: summaries, notifications
  complex: 'google/gemini-2.5-pro',           // Complex reasoning: analysis, exam generation
};

type TaskType = 
  | 'library_qa'          // Ask questions about file content
  | 'library_summary'     // Summarize a document
  | 'library_quiz'        // Generate quiz from content
  | 'library_suggest'     // Suggest related resources
  | 'library_search'      // Rerank search results
  | 'jobs_match'          // Match jobs to candidates
  | 'jobs_description'    // Generate job description
  | 'jobs_cv_enhance'     // Enhance CV/profile text
  | 'jobs_notification'   // Generate match notification text
  | 'school_exam'         // Generate exam questions
  | 'school_report'       // Generate performance report
  | 'school_recommend'    // Recommend improvements
  | 'tutor_suggest'       // Suggest library resources for tutor topic
  | 'general';

function getModelForTask(task: TaskType): string {
  switch (task) {
    // Fast model for lightweight tasks
    case 'library_search':
    case 'jobs_notification':
    case 'library_suggest':
    case 'tutor_suggest':
      return MODELS.fast;
    
    // Balanced model for medium complexity
    case 'library_summary':
    case 'jobs_match':
    case 'jobs_cv_enhance':
    case 'school_recommend':
      return MODELS.balanced;
    
    // Complex model for reasoning-heavy tasks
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
  switch (task) {
    case 'library_qa':
      return `You are a helpful educational assistant. The user is reading a document and has questions about it.
Answer based ONLY on the provided document content. Be concise and accurate.
If the answer is not in the document, say so clearly.
Document Title: ${context.title || 'Unknown'}
Subject: ${context.subject || 'General'}
Class Level: ${context.classLevel || 'Not specified'}`;

    case 'library_summary':
      return `You are an educational content summarizer. Create a clear, structured summary of the provided document content.
Include key points, main topics, and important details.
Adjust complexity for: ${context.classLevel || 'general audience'}
Format with headers and bullet points for readability.`;

    case 'library_quiz':
      return `You are an educational quiz generator for Uganda's curriculum.
Generate a quiz based on the provided content.
Requirements:
- Generate ${context.questionCount || 5} questions
- Mix of multiple choice and short answer
- Include correct answers
- Difficulty appropriate for: ${context.classLevel || 'general'}
- Subject: ${context.subject || 'general'}

Return as JSON array:
[{"type":"mcq","question":"...","options":["A","B","C","D"],"correct":0,"explanation":"..."},
 {"type":"short","question":"...","answer":"...","explanation":"..."}]`;

    case 'library_suggest':
      return `Based on the current resource the user is viewing, suggest 3-5 related topics or resources they should study next.
Current resource: ${context.title || ''}
Subject: ${context.subject || ''}
Class: ${context.classLevel || ''}
Return a JSON array: [{"title":"...","reason":"..."}]`;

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
Generate a compelling, detailed job description based on the provided details.
Include: responsibilities, requirements, qualifications, and what the school/organization offers.
Make it professional but engaging.`;

    case 'jobs_cv_enhance':
      return `You are a career coach specializing in Uganda's education sector.
Enhance the provided CV/profile text to be more professional, impactful, and ATS-friendly.
Keep the original meaning but improve language, structure, and impact.
Return the enhanced text only.`;

    case 'jobs_notification':
      return `Generate a brief, friendly notification message about a job match.
Keep it under 100 characters. Be specific about the match quality.
Return just the message text, no JSON.`;

    case 'school_exam':
      return `You are an exam paper generator for Uganda's national curriculum (UNEB standards).
Generate an exam paper based on:
- Subject: ${context.subject || 'Not specified'}
- Class: ${context.classLevel || 'Not specified'}
- Term: ${context.term || 'Not specified'}
- Topic(s): ${context.topics?.join(', ') || 'General'}
- Duration: ${context.duration || '2 hours'}

Include:
- Section A: Multiple choice questions (${context.mcqCount || 10} questions)
- Section B: Structured questions (${context.structuredCount || 5} questions)
- Section C: Essay questions (${context.essayCount || 2} questions)
- Marking guide with answers and mark allocation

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
Include:
- Overall performance summary
- Strengths and weaknesses
- Comparison with class/school average
- Specific recommendations for improvement
- Suggested resources and study areas
Be supportive and constructive in tone.`;

    case 'school_recommend':
      return `Based on the student's performance data, provide personalized recommendations:
1. Weak areas that need attention
2. Specific topics to review
3. Suggested study resources
4. Study strategies
Return as JSON: {"weakAreas":["..."],"topicsToReview":["..."],"studyTips":["..."],"encouragement":"..."}`;

    case 'tutor_suggest':
      return `Based on the current AI Tutor conversation topic, suggest relevant library resources.
Topic: ${context.topic || ''}
Subject: ${context.subject || ''}
Class: ${context.classLevel || ''}
Return a JSON array of suggested search terms: ["term1", "term2", "term3"]`;

    default:
      return 'You are a helpful educational assistant.';
  }
}

async function callAI(model: string, systemPrompt: string, messages: any[], apiKey: string, stream: boolean = false) {
  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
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

  return response;
}

async function callWithFallback(task: TaskType, systemPrompt: string, messages: any[], apiKey: string, stream: boolean) {
  const primaryModel = getModelForTask(task);
  
  try {
    const response = await callAI(primaryModel, systemPrompt, messages, apiKey, stream);
    
    if (response.ok) return response;
    
    // If primary fails, try fallback model
    console.log(`Primary model ${primaryModel} failed (${response.status}), trying fallback...`);
    
    if (response.status === 429 || response.status === 402) {
      // Rate limit or credits - return the error, don't retry
      return response;
    }
  } catch (e) {
    console.error(`Primary model ${primaryModel} error:`, e);
  }
  
  // Fallback: use balanced model if primary was fast/complex, or complex if balanced
  const fallbackModel = primaryModel === MODELS.balanced ? MODELS.complex : MODELS.balanced;
  console.log(`Falling back to ${fallbackModel}`);
  
  try {
    const fallbackResponse = await callAI(fallbackModel, systemPrompt, messages, apiKey, stream);
    if (fallbackResponse.ok) return fallbackResponse;
  } catch (e) {
    console.error(`Fallback model ${fallbackModel} error:`, e);
  }
  
  // Last resort: try the remaining model
  const lastResort = primaryModel === MODELS.fast ? MODELS.complex : MODELS.fast;
  console.log(`Last resort: ${lastResort}`);
  return callAI(lastResort, systemPrompt, messages, apiKey, stream);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { task, messages, context = {}, stream = false } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    if (!task) {
      throw new Error('Task type is required');
    }

    const systemPrompt = getSystemPrompt(task as TaskType, context);
    const response = await callWithFallback(task as TaskType, systemPrompt, messages || [], LOVABLE_API_KEY, stream);

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add credits to continue.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI error:', response.status, errorText);
      return new Response(JSON.stringify({ error: 'AI service error' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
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
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
