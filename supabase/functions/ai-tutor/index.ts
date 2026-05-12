import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";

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
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: claimsData, error: claimsErr } = await supabaseAuth.auth.getClaims(authHeader.replace('Bearer ', ''));
    if (claimsErr || !claimsData?.claims?.sub) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { messages, mode, level, classLevel, subject, action } = await req.json();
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
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
