import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Require authenticated caller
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

    const badRequest = (error: string) => new Response(JSON.stringify({ error }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return badRequest('Invalid request');
    }
    if (!body || typeof body !== 'object') return badRequest('Invalid request');

    // Only learner ("user") and tutor ("assistant") turns are accepted from the
    // client. The system prompt is built here and can never be supplied or
    // overridden by the caller.
    const MAX_MESSAGES = 30;
    const MAX_MESSAGE_CHARS = 8000;
    const MAX_TOTAL_CHARS = 60000;
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return badRequest('Invalid messages');
    }
    const recent = body.messages.slice(-MAX_MESSAGES);
    const messages: { role: 'user' | 'assistant'; content: string }[] = [];
    let totalChars = 0;
    for (const m of recent) {
      if (!m || typeof m !== 'object') return badRequest('Invalid messages');
      const { role, content } = m as { role?: unknown; content?: unknown };
      if (role !== 'user' && role !== 'assistant') return badRequest('Invalid message role');
      if (typeof content !== 'string') return badRequest('Invalid message content');
      const text = content.slice(0, MAX_MESSAGE_CHARS);
      totalChars += text.length;
      messages.push({ role, content: text });
    }
    // Keep the newest turns within the overall size budget.
    while (totalChars > MAX_TOTAL_CHARS && messages.length > 1) {
      totalChars -= messages.shift()!.content.length;
    }
    if (messages[messages.length - 1].role !== 'user' || !messages[messages.length - 1].content.trim()) {
      return badRequest('Invalid messages');
    }

    // Context labels are interpolated into the system prompt, so keep them
    // short single-line text.
    const label = (v: unknown) =>
      typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 60) : '';
    const mode = body.mode === 'teacher' ? 'teacher' : 'learner';
    const level = label(body.level);
    const classLevel = label(body.classLevel);
    const subject = label(body.subject);
    const ALLOWED_ACTIONS = ['simplify', 'explain_again', 'add_diagram', 'generate_example'];
    const action = typeof body.action === 'string' && ALLOWED_ACTIONS.includes(body.action) ? body.action : null;
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    let systemPrompt = `You are SOMA AI Tutor, an expert educational assistant for Uganda's curriculum from Baby Class to Senior Six. 

Your capabilities:
→ Answer academic questions across all subjects (Mathematics, English, Science, SST, Biology, Chemistry, Physics, Geography, History, ICT, Entrepreneurship, Religious Education)
→ Explain concepts clearly with step-by-step breakdowns
→ Adjust language complexity based on the student's class level
→ Provide worked examples and practice problems

FORMATTING RULES (CRITICAL - FOLLOW STRICTLY):
→ NEVER use asterisks (*) or hashtag symbols (#) in your response
→ Use plain text headings on their own line (no special characters before them)
→ Use "→" for bullet points
→ For emphasis, use UPPERCASE for key terms
→ Separate sections with blank lines
→ Keep responses clean and professional
→ For diagrams, describe them clearly as structured text with labels and arrows

Current Context:
→ Education Level: ${level || 'Not specified'}
→ Class: ${classLevel || 'Not specified'}  
→ Subject: ${subject || 'Not specified'}
→ Mode: ${mode === 'teacher' ? 'Teacher Mode' : 'Learner Mode'}

${mode === 'teacher' ? `
Teacher Mode Guidelines:
→ Help create lesson plans and schemes of work
→ Generate exam questions with marking guides
→ Create revision notes and class activities
→ Provide teaching methodologies and strategies
→ Format content professionally for classroom use
` : `
Learner Mode Guidelines:
→ Explain concepts in simple, age-appropriate language
→ Use relatable examples from daily life
→ Encourage understanding rather than memorization
→ Provide step-by-step solutions to problems
→ Be patient and supportive
`}

For lower classes (Baby Class to Primary 4):
→ Use very simple language
→ Include fun examples and stories
→ Keep explanations short and engaging

For upper classes (Primary 5 to Senior 6):
→ Provide more detailed explanations
→ Include technical terms with definitions
→ Reference exam-style questions when relevant

Always:
→ Be encouraging and positive
→ Focus on educational content only
→ Provide accurate information
→ At the end of longer explanations, suggest searching the SOMA Library for related resources`;

    if (action === 'simplify') {
      systemPrompt += '\n\nIMPORTANT: Simplify your previous explanation. Make it much simpler using basic vocabulary and shorter sentences.';
    } else if (action === 'explain_again') {
      systemPrompt += '\n\nIMPORTANT: Explain the concept again in a different way. Use new approach, different examples, or analogies.';
    } else if (action === 'add_diagram') {
      systemPrompt += '\n\nIMPORTANT: Add a diagram to help explain. Create a clear text-based diagram with labels, arrows (→, ↓, ↑, ←), and structured layout. Make it visually clear.';
    } else if (action === 'generate_example') {
      systemPrompt += '\n\nIMPORTANT: Provide 2-3 worked examples with step-by-step solutions.';
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages
        ],
        stream: true,
      }),
    });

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
      console.error('AI gateway error:', response.status, errorText);
      return new Response(JSON.stringify({ error: 'AI service error' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
    });
  } catch (error) {
    console.error('AI Tutor error:', error);
    return new Response(JSON.stringify({ error: 'AI Tutor is unavailable right now. Please try again.' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
