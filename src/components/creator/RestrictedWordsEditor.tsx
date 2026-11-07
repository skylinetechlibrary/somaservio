import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Row { id: string; word: string }

/** Creator-owned list of words that block new comments on their videos. */
export function RestrictedWordsEditor({ userId }: { userId: string | null }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const key = ["creator-restricted-words", userId];

  const { data: words = [], isLoading } = useQuery<Row[]>({
    queryKey: key,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("creator_comment_restrictions")
        .select("id, word")
        .eq("creator_id", userId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const add = async () => {
    // Allow several words at once, separated by commas or new lines.
    const items = [...new Set(draft.split(/[,\n]/).map((w) => w.trim()).filter(Boolean))];
    if (!items.length || !userId) return;
    setBusy(true);
    const { error } = await (supabase as any)
      .from("creator_comment_restrictions")
      .upsert(items.map((word) => ({ creator_id: userId, word, normalized_word: word })), { onConflict: "creator_id,normalized_word", ignoreDuplicates: true });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setDraft("");
    toast.success(items.length > 1 ? `${items.length} words restricted` : `"${items[0]}" restricted`);
    void qc.invalidateQueries({ queryKey: key });
  };

  const remove = async (row: Row) => {
    qc.setQueryData<Row[]>(key, (prev = []) => prev.filter((w) => w.id !== row.id));
    const { error } = await (supabase as any).from("creator_comment_restrictions").delete().eq("id", row.id);
    if (error) toast.error(error.message);
    void qc.invalidateQueries({ queryKey: key });
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        New comments on your videos that contain any of these words are blocked automatically. Matching ignores capital letters and simple punctuation tricks (for example "B.A.D" or "bad!").
      </p>
      <div className="flex items-center gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void add(); } }}
          placeholder="Type a word and press Enter"
          maxLength={200}
          aria-label="Restricted word"
        />
        <Button onClick={() => void add()} disabled={busy || !draft.trim()}><Plus className="mr-1 h-4 w-4" />Add</Button>
      </div>
      {isLoading ? null : words.length === 0 ? (
        <p className="text-sm text-muted-foreground">No restricted words yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {words.map((w) => (
            <span key={w.id} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-1 pl-3 pr-1 text-sm">
              {w.word}
              <button
                type="button"
                onClick={() => void remove(w)}
                className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
                aria-label={`Remove ${w.word}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
