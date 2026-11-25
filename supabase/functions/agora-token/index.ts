import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Agora RTC Token Builder
 * Implements AccessToken algorithm compatible with Agora SDK
 */

const VERSION = "006";
const PRIVILEGE_JOIN_CHANNEL = 1;
const PRIVILEGE_PUBLISH_AUDIO = 2;
const PRIVILEGE_PUBLISH_VIDEO = 3;
const PRIVILEGE_PUBLISH_DATA = 4;

class ByteBuf {
  private buffer: number[] = [];

  pack(): Uint8Array {
    return new Uint8Array(this.buffer);
  }

  putUint16(v: number): void {
    this.buffer.push(v & 0xff);
    this.buffer.push((v >> 8) & 0xff);
  }

  putUint32(v: number): void {
    this.buffer.push(v & 0xff);
    this.buffer.push((v >> 8) & 0xff);
    this.buffer.push((v >> 16) & 0xff);
    this.buffer.push((v >> 24) & 0xff);
  }

  putBytes(bytes: Uint8Array): void {
    this.putUint16(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      this.buffer.push(bytes[i]);
    }
  }

  putString(str: string): void {
    const encoder = new TextEncoder();
    this.putBytes(encoder.encode(str));
  }

  putTreeMap(map: Map<number, number>): void {
    this.putUint16(map.size);
    map.forEach((value, key) => {
      this.putUint16(key);
      this.putUint32(value);
    });
  }

  putRaw(bytes: Uint8Array): void {
    for (let i = 0; i < bytes.length; i++) {
      this.buffer.push(bytes[i]);
    }
  }
}

// Convert Uint8Array to base64 string
function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// HMAC-SHA256 implementation using Web Crypto API
async function hmacSha256Sign(key: Uint8Array, message: Uint8Array): Promise<Uint8Array> {
  // Create new ArrayBuffer copies to satisfy TypeScript
  const keyBuffer = new ArrayBuffer(key.length);
  new Uint8Array(keyBuffer).set(key);
  
  const messageBuffer = new ArrayBuffer(message.length);
  new Uint8Array(messageBuffer).set(message);
  
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBuffer,
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageBuffer);
  return new Uint8Array(signature);
}

// Generate AccessToken for Agora RTC
async function generateAccessToken(
  appId: string,
  appCertificate: string,
  channelName: string,
  uid: number,
  role: number, // 1 = publisher, 2 = subscriber
  privilegeExpireTs: number
): Promise<string> {
  const encoder = new TextEncoder();
  
  // Current timestamp and random salt
  const ts = Math.floor(Date.now() / 1000);
  const salt = Math.floor(Math.random() * 0xFFFFFFFF);
  
  // Build privileges map
  const privileges = new Map<number, number>();
  privileges.set(PRIVILEGE_JOIN_CHANNEL, privilegeExpireTs);
  
  if (role === 1) { // Publisher role
    privileges.set(PRIVILEGE_PUBLISH_AUDIO, privilegeExpireTs);
    privileges.set(PRIVILEGE_PUBLISH_VIDEO, privilegeExpireTs);
    privileges.set(PRIVILEGE_PUBLISH_DATA, privilegeExpireTs);
  }
  
  // Build message content
  const msgBuf = new ByteBuf();
  msgBuf.putUint32(salt);
  msgBuf.putUint32(ts);
  msgBuf.putTreeMap(privileges);
  const msgBytes = msgBuf.pack();
  
  // Build signing message: appId + channelName + uidStr + msgContent
  const uidStr = uid.toString();
  const signBuf = new ByteBuf();
  signBuf.putString(appId);
  signBuf.putString(channelName);
  signBuf.putString(uidStr);
  signBuf.putRaw(msgBytes);
  const signMessage = signBuf.pack();
  
  // Generate signature using HMAC-SHA256
  const signature = await hmacSha256Sign(encoder.encode(appCertificate), signMessage);
  
  // Build final token content
  const tokenBuf = new ByteBuf();
  tokenBuf.putBytes(signature);
  tokenBuf.putUint32(0); // crc channel - simplified
  tokenBuf.putUint32(0); // crc uid - simplified
  tokenBuf.putRaw(msgBytes);
  const tokenContent = tokenBuf.pack();
  
  // Encode token as base64
  const tokenBase64 = encodeBase64(tokenContent);
  
  // Return full token: VERSION + APP_ID + base64_content
  return VERSION + appId + tokenBase64;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Require authentication: anyone calling this must be a signed-in user
    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = getPublishableKey();
    if (!supabaseUrl || !anonKey) {
      console.error('agora-token: missing Supabase env');
      return new Response(
        JSON.stringify({ error: 'Internal server error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const jwt = authHeader.replace('Bearer ', '').trim();
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(jwt);
    if (claimsError || !claimsData?.claims?.sub) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const channelName = typeof body?.channelName === 'string' ? body.channelName : '';
    const role = body?.role === 1 ? 1 : 2; // default to audience (subscribe only)

    // Publishing is only for the host of an active live session using this channel.
    if (role === 1) {
      const callerId = claimsData.claims.sub as string;
      const { data: sessions } = await authClient
        .from('live_sessions')
        .select('id, room_name')
        .eq('teacher_id', callerId)
        .eq('is_active', true);
      const isHost = (sessions ?? []).some((s: any) =>
        s.room_name === channelName || `s${String(s.id).substring(0, 12)}` === channelName
      );
      if (!isHost) {
        return new Response(
          JSON.stringify({ error: 'Only the host can broadcast in this room' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }
    
    const AGORA_APP_ID = Deno.env.get('AGORA_APP_ID');
    const AGORA_APP_CERTIFICATE = Deno.env.get('AGORA_APP_CERTIFICATE');
    
    if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE) {
      console.error('Missing Agora credentials');
      throw new Error('Agora credentials not configured');
    }

    if (!channelName) {
      throw new Error('Channel name is required');
    }

    // Validate channel name length (max 64 bytes for Agora)
    if (channelName.length > 64) {
      throw new Error(`Channel name too long: ${channelName.length} chars (max 64)`);
    }

    console.log('Generating token for channel:', channelName, 'role:', role);

    // Token valid for 24 hours
    const expirationTimeInSeconds = 86400;
    const currentTs = Math.floor(Date.now() / 1000);
    const privilegeExpireTs = currentTs + expirationTimeInSeconds;
    
    // Use uid 0 for dynamic uid assignment
    const numericUid = 0;
    
    const token = await generateAccessToken(
      AGORA_APP_ID,
      AGORA_APP_CERTIFICATE,
      channelName,
      numericUid,
      role,
      privilegeExpireTs
    );

    console.log('Token generated successfully for channel:', channelName);

    return new Response(
      JSON.stringify({
        token,
        appId: AGORA_APP_ID,
        channelName,
        uid: numericUid.toString(),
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
