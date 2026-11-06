import { useEffect, useState } from "react";
import { GripVertical, Settings2 } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DEFAULT_PROFILE_TAB_ORDER, moveProfileTab } from "@/lib/profile-content-tabs";
import { toast } from "sonner";

function OrderRow({ value, index, count, disabled, onPosition }: { value: string; index: number; count: number; disabled: boolean; onPosition: (position: number) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: value, disabled });
  return <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`flex items-center gap-3 border-b border-border bg-background py-2 ${isDragging ? "relative z-10 opacity-80" : ""}`}>
    <Input key={`${value}-${index}`} type="number" min={1} max={count} defaultValue={index + 1} disabled={disabled} aria-label={`Order number for ${value}`} className="h-8 w-14 shrink-0 text-center" onBlur={(event) => onPosition(Number(event.target.value))} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
    <span className="flex-1 text-sm capitalize">{value}</span>
    <Button variant="ghost" size="icon" disabled={disabled} className="h-8 w-8 touch-none" aria-label={`Drag ${value}`} title={`Drag ${value}`} {...attributes} {...listeners}><GripVertical className="h-4 w-4" /></Button>
  </li>;
}

export default function ProfileTabOrderSettings({ order, onSave }: { order: string[]; onSave: (order: string[]) => Promise<void> }) {
  const [draft, setDraft] = useState(order);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  useEffect(() => setDraft(order), [order]);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setDraft((previous) => moveProfileTab(previous, String(active.id), previous.indexOf(String(over.id)) + 1));
  };
  const save = async () => {
    setSaving(true);
    try { await onSave(draft); toast.success("Profile tab order saved"); setOpen(false); }
    catch { toast.error("Unable to save profile tab order"); }
    finally { setSaving(false); }
  };
  return <>
    <Button variant="ghost" size="icon" className="h-9 w-8 shrink-0" aria-label="Profile menu settings" title="Profile menu settings" onClick={() => { setDraft(order); setOpen(true); }}><Settings2 className="h-4 w-4" /></Button>
    <Dialog open={open} onOpenChange={(value) => { if (!saving) setOpen(value); }}>
    <DialogContent className="max-h-[85dvh] max-w-[calc(100%-2rem)] overflow-y-auto rounded-lg sm:max-w-md">
      <DialogHeader><DialogTitle>Profile menu settings</DialogTitle></DialogHeader>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={draft} strategy={verticalListSortingStrategy}>
          <ol>{draft.map((value, index) => <OrderRow key={value} value={value} index={index} count={draft.length} disabled={saving} onPosition={(position) => setDraft((previous) => moveProfileTab(previous, value, position))} />)}</ol>
        </SortableContext>
      </DndContext>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" disabled={saving} onClick={() => setDraft([...DEFAULT_PROFILE_TAB_ORDER])}>Reset</Button>
        <Button size="sm" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save order"}</Button>
      </div>
    </DialogContent>
    </Dialog>
  </>;
}