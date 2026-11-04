import { useEffect, useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { DEFAULT_PROFILE_TAB_ORDER } from "@/lib/profile-content-tabs";
import { toast } from "sonner";

export default function ProfileTabOrderSettings({ order, onSave }: { order: string[]; onSave: (order: string[]) => Promise<void> }) {
  const [draft, setDraft] = useState(order);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(order), [order]);
  const move = (index: number, delta: number) => {
    setDraft((previous) => {
      const next = [...previous];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
  };
  const save = async () => {
    setSaving(true);
    try { await onSave(draft); toast.success("Profile tab order saved"); }
    catch { toast.error("Unable to save profile tab order"); }
    finally { setSaving(false); }
  };
  return <Card>
    <CardHeader className="px-4 pb-2 pt-4"><CardTitle className="text-base">Profile menu settings</CardTitle></CardHeader>
    <CardContent className="space-y-2 px-4 pb-3">
      <ol className="divide-y divide-border">
        {draft.map((value, index) => <li key={value} className="flex items-center justify-between gap-2 py-1 text-sm">
          <span>{value[0].toUpperCase() + value.slice(1)}</span>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={saving || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${value} up`} title={`Move ${value} up`}><ArrowUp className="h-3.5 w-3.5" /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={saving || index === draft.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${value} down`} title={`Move ${value} down`}><ArrowDown className="h-3.5 w-3.5" /></Button>
          </div>
        </li>)}
      </ol>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" disabled={saving} onClick={() => setDraft([...DEFAULT_PROFILE_TAB_ORDER])}>Reset</Button>
        <Button size="sm" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save order"}</Button>
      </div>
    </CardContent>
  </Card>;
}