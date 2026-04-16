import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface DocumentChunkMatch {
  chunk_id: string;
  resource_document_id: string;
  resource_id: string;
  chunk_index: number;
  page_start: number;
  page_end: number;
  word_count: number;
  content: string;
  metadata: Record<string, any> | null;
  similarity: number;
}

export interface ResourceDocumentState {
  status: "idle" | "extracting" | "indexing" | "ready" | "error";
  documentId: string | null;
  pageCount: number;
  chunkCount: number;
  error: string | null;
}

const indexedResources = new Map<string, { documentId: string; chunkCount: number; pageCount: number }>();

export function useResourceDocument(resourceId: string | null) {
  const [state, setState] = useState<ResourceDocumentState>({
    status: "idle",
    documentId: null,
    pageCount: 0,
    chunkCount: 0,
    error: null,
  });
  const inflight = useRef<Promise<void> | null>(null);

  useEffect(() => {
    if (!resourceId) return;
    const cached = indexedResources.get(resourceId);
    if (cached) {
      setState({
        status: "ready",
        documentId: cached.documentId,
        chunkCount: cached.chunkCount,
        pageCount: cached.pageCount,
        error: null,
      });
    }
  }, [resourceId]);

  const ensureIndexed = useCallback(
    async (fullText: string, pageCount: number) => {
      if (!resourceId) return;
      const cached = indexedResources.get(resourceId);
      if (cached) {
        setState({ status: "ready", documentId: cached.documentId, chunkCount: cached.chunkCount, pageCount: cached.pageCount, error: null });
        return;
      }
      if (inflight.current) return inflight.current;

      const trimmed = fullText.trim();
      if (!trimmed) {
        setState({ status: "error", documentId: null, chunkCount: 0, pageCount, error: "No text could be extracted from this document." });
        return;
      }

      setState((s) => ({ ...s, status: "indexing", error: null, pageCount }));
      inflight.current = (async () => {
        try {
          const { data, error } = await supabase.functions.invoke("index-resource-document", {
            body: { resourceId, fullText: trimmed, pageCount },
          });
          if (error) throw error;
          if (!data || data.error) throw new Error(data?.error || "Indexing failed");
          indexedResources.set(resourceId, {
            documentId: data.documentId,
            chunkCount: data.chunkCount || 0,
            pageCount: data.pageCount || pageCount,
          });
          setState({
            status: "ready",
            documentId: data.documentId,
            chunkCount: data.chunkCount || 0,
            pageCount: data.pageCount || pageCount,
            error: null,
          });
        } catch (e: any) {
          console.error("Index resource error", e);
          setState({ status: "error", documentId: null, chunkCount: 0, pageCount, error: e?.message || "Failed to index document" });
        } finally {
          inflight.current = null;
        }
      })();
      return inflight.current;
    },
    [resourceId],
  );

  const search = useCallback(
    async (query: string, matchCount = 6): Promise<DocumentChunkMatch[]> => {
      if (!resourceId || !query.trim()) return [];
      try {
        const { data, error } = await supabase.functions.invoke("search-resource-document", {
          body: { resourceId, query, matchCount },
        });
        if (error) throw error;
        return (data?.matches || []) as DocumentChunkMatch[];
      } catch (e) {
        console.error("Search resource error", e);
        return [];
      }
    },
    [resourceId],
  );

  return { state, ensureIndexed, search };
}