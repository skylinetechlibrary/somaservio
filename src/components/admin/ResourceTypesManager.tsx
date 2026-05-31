import { useEffect, useState } from "react";
import { Plus, Trash2, Save, ChevronDown, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";

interface ResourceTypeRow {
  id: string;
  name: string;
  display_order: number;
  active: boolean;
}

interface FilterRow {
  id?: string;
  resource_type: string;
  filter_key: string;
  option_id: string;
  option_name: string;
  display_order: number;
  applies_to_classes: string[] | null;
  active: boolean;
}

const ALL_CLASSES = Object.values(CLASS_LEVELS_BY_EDUCATION).flat() as { id: string; name: string }[];

const ResourceTypesManager = () => {
  const { toast } = useToast();
  const [types, setTypes] = useState<ResourceTypeRow[]>([]);
  const [filtersByType, setFiltersByType] = useState<Record<string, FilterRow[]>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [newType, setNewType] = useState({ id: "", name: "" });

  const load = async () => {
    setLoading(true);
    const [{ data: t }, { data: f }] = await Promise.all([
      (supabase as any).from("resource_types").select("*").order("display_order"),
      (supabase as any).from("resource_type_filters").select("*").order("display_order"),
    ]);
    setTypes((t || []) as ResourceTypeRow[]);
    const grouped: Record<string, FilterRow[]> = {};
    ((f || []) as FilterRow[]).forEach((r) => {
      grouped[r.resource_type] = grouped[r.resource_type] || [];
      grouped[r.resource_type].push(r);
    });
    setFiltersByType(grouped);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const saveType = async (row: ResourceTypeRow) => {
    const { error } = await (supabase as any)
      .from("resource_types")
      .update({ name: row.name, display_order: row.display_order, active: row.active })
      .eq("id", row.id);
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Saved", description: row.name });
  };

  const addType = async () => {
    if (!newType.id.trim() || !newType.name.trim()) {
      toast({ title: "Missing fields", description: "ID and name are required.", variant: "destructive" });
      return;
    }
    const id = newType.id.trim().toLowerCase().replace(/\s+/g, "_");
    const { error } = await (supabase as any).from("resource_types").insert({
      id,
      name: newType.name.trim(),
      display_order: types.length + 1,
      active: true,
    });
    if (error) toast({ title: "Add failed", description: error.message, variant: "destructive" });
    else {
      setNewType({ id: "", name: "" });
      load();
    }
  };

  const deleteType = async (id: string) => {
    if (!confirm("Delete this resource type? Its filter options will also be removed.")) return;
    await (supabase as any).from("resource_type_filters").delete().eq("resource_type", id);
    const { error } = await (supabase as any).from("resource_types").delete().eq("id", id);
    if (error) toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    else load();
  };

  const addFilter = (resource_type: string) => {
    setFiltersByType((prev) => ({
      ...prev,
      [resource_type]: [
        ...(prev[resource_type] || []),
        {
          resource_type,
          filter_key: "paper_category",
          option_id: "",
          option_name: "",
          display_order: (prev[resource_type]?.length || 0) + 1,
          applies_to_classes: null,
          active: true,
        },
      ],
    }));
  };

  const updateFilter = (resource_type: string, idx: number, patch: Partial<FilterRow>) => {
    setFiltersByType((prev) => {
      const next = { ...prev };
      next[resource_type] = next[resource_type].map((f, i) => (i === idx ? { ...f, ...patch } : f));
      return next;
    });
  };

  const saveFilter = async (resource_type: string, idx: number) => {
    const f = filtersByType[resource_type][idx];
    if (!f.option_id || !f.option_name || !f.filter_key) {
      toast({ title: "Missing fields", description: "Option ID, name, and filter key are required.", variant: "destructive" });
      return;
    }
    const payload = {
      resource_type: f.resource_type,
      filter_key: f.filter_key,
      option_id: f.option_id.trim(),
      option_name: f.option_name.trim(),
      display_order: f.display_order,
      applies_to_classes: f.applies_to_classes && f.applies_to_classes.length > 0 ? f.applies_to_classes : null,
      active: f.active,
    };
    let error;
    if (f.id) {
      ({ error } = await (supabase as any).from("resource_type_filters").update(payload).eq("id", f.id));
    } else {
      const res = await (supabase as any).from("resource_type_filters").insert(payload).select("id").single();
      error = res.error;
      if (!error) updateFilter(resource_type, idx, { id: res.data.id });
    }
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Filter saved" });
  };

  const deleteFilter = async (resource_type: string, idx: number) => {
    const f = filtersByType[resource_type][idx];
    if (f.id) {
      const { error } = await (supabase as any).from("resource_type_filters").delete().eq("id", f.id);
      if (error) {
        toast({ title: "Delete failed", description: error.message, variant: "destructive" });
        return;
      }
    }
    setFiltersByType((prev) => ({
      ...prev,
      [resource_type]: prev[resource_type].filter((_, i) => i !== idx),
    }));
  };

  const toggleClassOnFilter = (resource_type: string, idx: number, classId: string) => {
    const f = filtersByType[resource_type][idx];
    const cur = f.applies_to_classes || [];
    const next = cur.includes(classId) ? cur.filter((c) => c !== classId) : [...cur, classId];
    updateFilter(resource_type, idx, { applies_to_classes: next });
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground p-4">Loading…</p>;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Resource Type</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-2">
          <Input placeholder="id (e.g. revision_kits)" value={newType.id} onChange={(e) => setNewType({ ...newType, id: e.target.value })} />
          <Input placeholder="Display name" value={newType.name} onChange={(e) => setNewType({ ...newType, name: e.target.value })} />
          <Button onClick={addType}><Plus className="h-4 w-4 mr-1" /> Add</Button>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {types.map((t) => {
          const isOpen = !!expanded[t.id];
          const filters = filtersByType[t.id] || [];
          return (
            <Card key={t.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setExpanded({ ...expanded, [t.id]: !isOpen })} className="justify-start sm:w-auto">
                    {isOpen ? <ChevronDown className="h-4 w-4 mr-1" /> : <ChevronRight className="h-4 w-4 mr-1" />}
                    <span className="font-mono text-xs text-muted-foreground mr-2">{t.id}</span>
                  </Button>
                  <Input
                    value={t.name}
                    onChange={(e) => setTypes((p) => p.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)))}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    value={t.display_order}
                    onChange={(e) => setTypes((p) => p.map((x) => (x.id === t.id ? { ...x, display_order: Number(e.target.value) } : x)))}
                    className="w-20"
                  />
                  <div className="flex items-center gap-2">
                    <Switch checked={t.active} onCheckedChange={(v) => setTypes((p) => p.map((x) => (x.id === t.id ? { ...x, active: v } : x)))} />
                    <span className="text-xs text-muted-foreground">Active</span>
                  </div>
                  <Button size="sm" onClick={() => saveType(t)}><Save className="h-4 w-4" /></Button>
                  <Button size="sm" variant="destructive" onClick={() => deleteType(t.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </CardHeader>
              {isOpen && (
                <CardContent className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium">Filter options</h4>
                    <Button size="sm" variant="outline" onClick={() => addFilter(t.id)}><Plus className="h-4 w-4 mr-1" /> Add option</Button>
                  </div>
                  {filters.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No filter options yet.</p>
                  ) : (
                    filters.map((f, idx) => (
                      <div key={f.id || `new-${idx}`} className="border rounded-lg p-3 space-y-2 bg-muted/30">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <div>
                            <Label className="text-xs">Filter key</Label>
                            <Input value={f.filter_key} onChange={(e) => updateFilter(t.id, idx, { filter_key: e.target.value })} />
                          </div>
                          <div>
                            <Label className="text-xs">Option ID</Label>
                            <Input value={f.option_id} onChange={(e) => updateFilter(t.id, idx, { option_id: e.target.value })} />
                          </div>
                          <div>
                            <Label className="text-xs">Option name</Label>
                            <Input value={f.option_name} onChange={(e) => updateFilter(t.id, idx, { option_name: e.target.value })} />
                          </div>
                          <div>
                            <Label className="text-xs">Order</Label>
                            <Input type="number" value={f.display_order} onChange={(e) => updateFilter(t.id, idx, { display_order: Number(e.target.value) })} />
                          </div>
                        </div>
                        <div>
                          <Label className="text-xs">Applies to classes (none selected = all classes)</Label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 mt-1 max-h-40 overflow-y-auto p-2 border rounded bg-background">
                            {ALL_CLASSES.map((c) => (
                              <label key={c.id} className="flex items-center gap-1 text-xs cursor-pointer">
                                <Checkbox
                                  checked={(f.applies_to_classes || []).includes(c.id)}
                                  onCheckedChange={() => toggleClassOnFilter(t.id, idx, c.id)}
                                />
                                <span>{c.name}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Switch checked={f.active} onCheckedChange={(v) => updateFilter(t.id, idx, { active: v })} />
                            <span className="text-xs">Active</span>
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => saveFilter(t.id, idx)}><Save className="h-4 w-4 mr-1" /> Save</Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteFilter(t.id, idx)}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default ResourceTypesManager;
