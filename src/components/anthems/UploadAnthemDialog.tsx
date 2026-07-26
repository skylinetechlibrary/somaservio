import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2 } from "@/lib/r2";
import { toast } from "sonner";
import { ANTHEM_CATEGORIES } from "@/hooks/useAnthems";
import { Loader2, UploadCloud } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onUploaded?: () => void;
  forceCategory?: string;
  defaultTribeOrKingdom?: string;
  /** When provided, the dialog edits this anthem instead of creating a new one. */
  anthem?: any | null;
}

export default function UploadAnthemDialog({ open, onOpenChange, onUploaded, forceCategory, defaultTribeOrKingdom, anthem }: Props) {
  const isEdit = !!anthem?.id;
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    title: "", category: forceCategory ?? "national", region: "",
    tribe_or_kingdom: defaultTribeOrKingdom ?? "",
    language: "", lyrics: "", translation: "", meaning: "",
  });
  const [cover, setCover] = useState<File | null>(null);
  const [audio, setAudio] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    setCover(null); setAudio(null);
    if (anthem) {
      setF({
        title: anthem.title ?? "",
        category: anthem.category ?? forceCategory ?? "national",
        region: anthem.region ?? "",
        tribe_or_kingdom: anthem.tribe_or_kingdom ?? defaultTribeOrKingdom ?? "",
        language: anthem.language ?? "",
        lyrics: anthem.lyrics ?? "",
        translation: anthem.translation ?? "",
        meaning: anthem.meaning ?? "",
      });
    } else {
      setF({
        title: "", category: forceCategory ?? "national", region: "",
        tribe_or_kingdom: defaultTribeOrKingdom ?? "",
        language: "", lyrics: "", translation: "", meaning: "",
      });
    }
  }, [open, anthem?.id]);

  const submit = async () => {
    if (!f.title || (!audio && !isEdit)) { toast.error("Title and audio file are required"); return; }
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // IMPORTANT: use sanitized random filenames (same pattern as Resources upload).
      // Raw `file.name` often contains spaces, parentheses or non-ASCII chars that
      // cause SigV4 canonical-URI / request-URL encoding mismatches → R2 returns 403.
      const safeName = (orig: string) => {
        const ext = (orig.split(".").pop() || "bin").replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "bin";
        return `${Date.now()}-${Math.random().toString(36).substring(2, 10)}.${ext}`;
      };

      let cover_url: string | null = null;
      if (cover) {
        const path = `${user.id}/${safeName(cover.name)}`;
        const up = await uploadToR2("anthem-covers", path, cover, cover.type);
        cover_url = up.publicUrl;
      }

      let audio_url: string | null = null;
      if (audio) {
        const audioPath = `${user.id}/${safeName(audio.name)}`;
        const audioUp = await uploadToR2("anthem-audio", audioPath, audio, audio.type || "audio/mpeg");
        audio_url = audioUp.publicUrl;
      }

      const base: any = {
        title: f.title, category: f.category, region: f.region || null,
        tribe_or_kingdom: f.tribe_or_kingdom || null, language: f.language || null,
        lyrics: f.lyrics || null, translation: f.translation || null, meaning: f.meaning || null,
      };
      if (cover_url) base.cover_url = cover_url;
      if (audio_url) base.audio_url = audio_url;

      if (isEdit) {
        const { error: updErr } = await (supabase as any).from("anthems").update(base).eq("id", anthem.id);
        if (updErr) throw updErr;
      } else {
        const { error: insErr } = await (supabase as any).from("anthems")
          .insert({ ...base, uploader_id: user.id, is_published: true });
        if (insErr) throw insErr;
      }
      toast.success(isEdit ? "Anthem updated" : "Anthem uploaded");
      onOpenChange(false);
      setF({ title: "", category: forceCategory ?? "national", region: "", tribe_or_kingdom: defaultTribeOrKingdom ?? "", language: "", lyrics: "", translation: "", meaning: "" });
      setCover(null); setAudio(null);
      onUploaded?.();
    } catch (e: any) {
      toast.error(e.message ?? (isEdit ? "Update failed" : "Upload failed"));
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-950 border-zinc-800 text-zinc-100 max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="text-amber-400">{isEdit ? "Edit Anthem" : "Upload Anthem"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><Label>Title *</Label><Input className="bg-zinc-900 border-zinc-800" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
            <div>
              <Label>Category</Label>
              <Select value={f.category} onValueChange={v => setF({ ...f, category: v })} disabled={!!forceCategory}>
                <SelectTrigger className="bg-zinc-900 border-zinc-800"><SelectValue /></SelectTrigger>
                <SelectContent>{ANTHEM_CATEGORIES.filter(c => !["all", "trending"].includes(c.id)).map(c => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Region</Label><Input className="bg-zinc-900 border-zinc-800" value={f.region} onChange={e => setF({ ...f, region: e.target.value })} /></div>
            <div><Label>Tribe / Kingdom</Label><Input className="bg-zinc-900 border-zinc-800" value={f.tribe_or_kingdom} onChange={e => setF({ ...f, tribe_or_kingdom: e.target.value })} /></div>
            <div><Label>Language</Label><Input className="bg-zinc-900 border-zinc-800" value={f.language} onChange={e => setF({ ...f, language: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><Label>Cover Image</Label><Input className="bg-zinc-900 border-zinc-800" type="file" accept="image/*" onChange={e => setCover(e.target.files?.[0] ?? null)} /></div>
            <div><Label>{isEdit ? "Replace Audio File" : "Audio File *"}</Label><Input className="bg-zinc-900 border-zinc-800" type="file" accept="audio/*" onChange={e => setAudio(e.target.files?.[0] ?? null)} /></div>
          </div>
          <div><Label>Lyrics</Label><Textarea rows={4} className="bg-zinc-900 border-zinc-800" value={f.lyrics} onChange={e => setF({ ...f, lyrics: e.target.value })} /></div>
          <div><Label>Translation</Label><Textarea rows={3} className="bg-zinc-900 border-zinc-800" value={f.translation} onChange={e => setF({ ...f, translation: e.target.value })} /></div>
          <div><Label>Meaning / History</Label><Textarea rows={3} className="bg-zinc-900 border-zinc-800" value={f.meaning} onChange={e => setF({ ...f, meaning: e.target.value })} /></div>
          <Button onClick={submit} disabled={busy} className="bg-amber-500 hover:bg-amber-600 text-black font-semibold">
            {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <UploadCloud className="h-4 w-4 mr-2" />}
            {isEdit ? "Save Changes" : "Publish Anthem"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
