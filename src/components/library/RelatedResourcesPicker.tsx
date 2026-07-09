import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export type RelatedRef = { id: string; title: string; relation_type?: string };

interface Props {
  currentResourceId?: string;
  value: RelatedRef[];
  onChange: (v: RelatedRef[]) => void;
}

const RelatedResourcesPicker = ({ currentResourceId, value, onChange }: Props) => {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; title: string }[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!currentResourceId) return;
    (supabase.from("resource_relations" as any) as any)
      .select("target_resource_id, relation_type, resources:target_resource_id(id,title)")
      .eq("source_resource_id", currentResourceId)
      .then((res: any) => {
        if (res.data) {
          onChange(res.data
            .filter((r: any) => r.resources)
            .map((r: any) => ({ id: r.resources.id, title: r.resources.title, relation_type: r.relation_type })));
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentResourceId]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults([]); return; }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      const { data } = await (supabase.from("resources") as any)
        .select("id, title")
        .ilike("title", `%${term}%`)
        .eq("status", "approved")
        .limit(8);
      if (!cancelled) {
        setResults(((data as any) || []).filter((r: any) => r.id !== currentResourceId));
        setSearching(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, currentResourceId]);

  const selectedIds = useMemo(() => new Set(value.map(v => v.id)), [value]);

  const add = (r: { id: string; title: string }) => {
    if (selectedIds.has(r.id)) return;
    onChange([...value, { ...r, relation_type: "related" }]);
    setQ("");
    setResults([]);
  };

  const remove = (id: string) => onChange(value.filter(v => v.id !== id));

  return (
    <div className="space-y-2 p-3 rounded-lg border bg-muted/20">
      <Label className="text-sm font-semibold">Related Resources (optional)</Label>
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          className="pl-7 h-8 text-xs"
          placeholder="Search resources to link…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {results.length > 0 && (
          <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-md max-h-56 overflow-auto">
            {results.map(r => (
              <button
                key={r.id}
                type="button"
                className="w-full text-left px-2 py-1.5 text-xs hover:bg-accent"
                onClick={() => add(r)}
              >
                {r.title}
              </button>
            ))}
          </div>
        )}
        {searching && <p className="text-[10px] text-muted-foreground mt-1">Searching…</p>}
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        {value.map(r => (
          <Badge key={r.id} variant="secondary" className="gap-1 text-[11px]">
            {r.title}
            <Button type="button" variant="ghost" size="icon" className="h-4 w-4" onClick={() => remove(r.id)}>
              <X className="h-3 w-3" />
            </Button>
          </Badge>
        ))}
      </div>
    </div>
  );
};

/**
 * Syncs related-resource relations for a source resource: inserts new links,
 * deletes removed ones. Uses simple sync (delete-all + reinsert) for correctness.
 */
export async function persistRelations(sourceResourceId: string, items: RelatedRef[]) {
  await (supabase.from("resource_relations" as any) as any)
    .delete()
    .eq("source_resource_id", sourceResourceId);
  if (items.length === 0) return;
  await (supabase.from("resource_relations" as any) as any).insert(
    items.map(r => ({
      source_resource_id: sourceResourceId,
      target_resource_id: r.id,
      relation_type: r.relation_type || "related",
    })),
  );
}

export default RelatedResourcesPicker;
