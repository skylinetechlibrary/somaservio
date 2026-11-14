import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { chunkText, embedText } from "../_shared/embeddings.ts";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PARSER_VERSION = "v2-client-text";

async function hashText(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function inferPageRange(chunkContent: string, fallbackPage: number): { start: number; end: number } {
  const matches = Array.from(chunkContent.matchAll(/---\s*Page\s+(\d+)\s*---/gi));
  if (matches.length === 0) return { start: fallbackPage, end: fallbackPage };
  const first = parseInt(matches[0][1], 10);
  const last = parseInt(matches[matches.length - 1][1], 10);
  return { start: isNaN(first) ? fallbackPage : first, end: isNaN(last) ? fallbackPage : last };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_ROLE = getSecretKey();
    const ANON_KEY = getPublishableKey();
    if (!SUPABASE_URL || !SERVICE_ROLE || !ANON_KEY) throw new Error("Missing Supabase config");

    // Require authenticated caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabaseAuth = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsErr } = await supabaseAuth.auth.getClaims(
      authHeader.replace("Bearer ", "")
    );
    if (claimsErr || !claimsData?.claims?.sub) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerId = claimsData.claims.sub as string;

    const body = await req.json().catch(() => ({}));
    const resourceId = body?.resourceId as string | undefined;
    const fullText = (body?.fullText as string | undefined)?.trim() || "";
    const pageCount = Math.max(1, parseInt(body?.pageCount, 10) || 1);
    const force = !!body?.force;

    if (!resourceId) {
      return new Response(JSON.stringify({ error: "resourceId is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!fullText) {
      return new Response(JSON.stringify({ error: "fullText is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Confirm resource exists and caller is allowed to (re)index it.
    const { data: resource, error: resourceErr } = await supabase
      .from("resources")
      .select("id, title, subject, class_level, uploader_id, uploaded_by_user_id, exam_board_id")
      .eq("id", resourceId)
      .maybeSingle();
    if (resourceErr) throw resourceErr;
    if (!resource) {
      return new Response(JSON.stringify({ error: "Resource not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Authorization: uploader, exam-board owner of the resource, or admin
    const isUploader =
      resource.uploader_id === callerId || resource.uploaded_by_user_id === callerId;

    let isAdmin = false;
    {
      const { data: roleRow } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", callerId)
        .eq("role", "admin")
        .maybeSingle();
      isAdmin = !!roleRow;
    }

    let isBoardOwner = false;
    if (!isUploader && !isAdmin && resource.exam_board_id) {
      const { data: board } = await supabase
        .from("exam_boards")
        .select("user_id")
        .eq("id", resource.exam_board_id)
        .maybeSingle();
      isBoardOwner = board?.user_id === callerId;
    }

    if (!isUploader && !isAdmin && !isBoardOwner) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const contentHash = await hashText(`${PARSER_VERSION}|${fullText}`);

    const { data: existingDoc } = await supabase
      .from("resource_documents")
      .select("id, content_hash, processing_status, chunk_count, page_count")
      .eq("resource_id", resourceId)
      .maybeSingle();

    if (existingDoc && existingDoc.content_hash === contentHash && existingDoc.processing_status === "ready" && !force) {
      return new Response(JSON.stringify({
        status: "ready",
        cached: true,
        documentId: existingDoc.id,
        chunkCount: existingDoc.chunk_count,
        pageCount: existingDoc.page_count,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let documentId = existingDoc?.id as string | undefined;
    if (!documentId) {
      const { data: inserted, error: insertErr } = await supabase
        .from("resource_documents")
        .insert({
          resource_id: resourceId,
          content_hash: contentHash,
          parser_version: PARSER_VERSION,
          processing_status: "processing",
          full_text: fullText.slice(0, 1_000_000),
          page_count: pageCount,
          chunk_count: 0,
          last_processed_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (insertErr) throw insertErr;
      documentId = inserted.id;
    } else {
      await supabase
        .from("resource_documents")
        .update({
          content_hash: contentHash,
          parser_version: PARSER_VERSION,
          processing_status: "processing",
          full_text: fullText.slice(0, 1_000_000),
          page_count: pageCount,
          last_processed_at: new Date().toISOString(),
        })
        .eq("id", documentId);

      await supabase
        .from("resource_document_chunks")
        .delete()
        .eq("resource_document_id", documentId);
    }

    const chunks = chunkText(fullText, { targetWords: 450, maxWords: 700, overlapWords: 60 });
    const totalChunks = chunks.length;

    const rows = chunks.map((content, index) => {
      const fallbackPage = Math.max(1, Math.min(pageCount, Math.round(((index + 0.5) / Math.max(totalChunks, 1)) * pageCount)));
      const { start, end } = inferPageRange(content, fallbackPage);
      return {
        resource_document_id: documentId!,
        resource_id: resourceId,
        chunk_index: index,
        page_start: start,
        page_end: end,
        word_count: content.split(/\s+/).filter(Boolean).length,
        content,
        embedding: embedText(content),
        metadata: { subject: resource.subject || null, class_level: resource.class_level || null },
      };
    });

    const BATCH = 25;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const { error: chunkErr } = await supabase.from("resource_document_chunks").insert(batch);
      if (chunkErr) throw chunkErr;
    }

    await supabase
      .from("resource_documents")
      .update({
        processing_status: "ready",
        chunk_count: totalChunks,
        indexed_at: new Date().toISOString(),
      })
      .eq("id", documentId);

    return new Response(JSON.stringify({
      status: "ready",
      cached: false,
      documentId,
      chunkCount: totalChunks,
      pageCount,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("index-resource-document error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});