import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { embedText } from "../_shared/embeddings.ts";
import { getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const ANON_KEY = getPublishableKey();
    if (!SUPABASE_URL || !ANON_KEY) throw new Error("Missing Supabase config");

    const body = await req.json().catch(() => ({}));
    const resourceId = body?.resourceId as string | undefined;
    const query = (body?.query as string | undefined)?.trim() || "";
    const matchCount = Math.min(Math.max(parseInt(body?.matchCount, 10) || 6, 1), 12);

    if (!resourceId || !query) {
      return new Response(JSON.stringify({ error: "resourceId and query are required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization") || `Bearer ${ANON_KEY}`;
    const supabase = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const embedding = embedText(query);
    const { data, error } = await supabase.rpc("match_resource_document_chunks", {
      p_resource_id: resourceId,
      p_query_embedding: embedding,
      p_match_count: matchCount,
      p_min_similarity: 0.02,
    });
    if (error) throw error;

    return new Response(JSON.stringify({ matches: data || [] }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("search-resource-document error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});