import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Agora Token Generation (RTC Token Builder)
function generateAgoraToken(appId: string, appCertificate: string, channelName: string, uid: string, role: number, expirationTime: number) {
  const crypto = globalThis.crypto.subtle;
  
  // Simple token generation for Agora (this is a simplified version)
  // In production, use the official Agora token generation library
  const timestamp = Math.floor(Date.now() / 1000);
  const expiredTs = timestamp + expirationTime;
  
  // For now, return a placeholder - you should use the official Agora token generator
  // Install agora-access-token package in production
  const token = btoa(`${appId}:${channelName}:${uid}:${expiredTs}`);
  
  return token;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { channelName, uid, role = 1 } = await req.json();
    
    const AGORA_APP_ID = Deno.env.get('AGORA_APP_ID');
    const AGORA_APP_CERTIFICATE = Deno.env.get('AGORA_APP_CERTIFICATE');
    
    if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE) {
      throw new Error('Agora credentials not configured');
    }

    if (!channelName) {
      throw new Error('Channel name is required');
    }

    // Generate token valid for 24 hours
    const expirationTime = 86400;
    const token = generateAgoraToken(
      AGORA_APP_ID,
      AGORA_APP_CERTIFICATE,
      channelName,
      uid || '0',
      role,
      expirationTime
    );

    return new Response(
      JSON.stringify({
        token,
        appId: AGORA_APP_ID,
        channelName,
        uid: uid || '0',
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error generating Agora token:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
