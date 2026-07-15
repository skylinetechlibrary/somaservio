import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Music, Plus, Trash2, Search, Loader2, EyeOff, Eye } from "lucide-react";
import UploadAnthemDialog from "./UploadAnthemDialog";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";

interface Props {
  /** When set, only manage anthems for this school (forces category=school). */
  schoolName?: string;
  /** Restrict upload form to school category only. */
  schoolOnly?: boolean;
}

export default function AnthemsManager({ schoolName, schoolOnly = false }: Props) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { isBlockedByPendingSchool, pendingSchool } = useSchoolOwnerStatus();
  const schoolUploadsLocked = schoolOnly && isBlockedByPendingSchool;

  const load = useCallback(async () => {
    setLoading(true);
    let q: any = (supabase as any).from("anthems").select("*").order("created_at", { ascending: false });
    if (schoolOnly) {
      q = q.eq("category", "school");
      if (schoolName) q = q.eq("tribe_or_kingdom", schoolName);
    }
    if (search.trim()) q = q.ilike("title", `%${search.trim()}%`);
    const { data, error } = await q.limit(300);
    if (error) toast.error(error.message);
    setItems(data ?? []);
    setLoading(false);
  }, [schoolOnly, schoolName, search]);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!confirm("Delete this anthem? This cannot be undone.")) return;
    if (schoolUploadsLocked) return toast.error(`${pendingSchool?.name ?? "Your school"} must be approved before managing anthems`);
    setBusyId(id);
    const { error } = await (supabase as any).from("anthems").delete().eq("id", id);
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success("Anthem deleted");
    void load();
  };

  const togglePublish = async (a: any) => {
    setBusyId(a.id);
    if (schoolUploadsLocked) return toast.error(`${pendingSchool?.name ?? "Your school"} must be approved before publishing anthems`);
    const { error } = await (supabase as any).from("anthems")
      .update({ is_published: !a.is_published }).eq("id", a.id);
    setBusyId(null);
    if (error) return toast.error(error.message);
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Music className="h-5 w-5 text-amber-500" />
            {schoolOnly ? "School Anthems" : "Anthems Management"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {schoolOnly
              ? "Upload and manage anthems for your school."
              : "Upload and manage all platform anthems."}
          </p>
        </div>
        <Button
          onClick={() => schoolUploadsLocked ? toast.error(`${pendingSchool?.name ?? "Your school"} must be approved before uploading anthems`) : setUploadOpen(true)}
          disabled={schoolUploadsLocked}
          title={schoolUploadsLocked ? `${pendingSchool?.name ?? "Your school"} is still under review` : "Upload Anthem"}
          className="bg-amber-500 hover:bg-amber-600 text-black font-semibold"
        >
          <Plus className="h-4 w-4 mr-1" /> Upload Anthem
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search anthems..." value={search}
          onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <Card className="p-10 text-center text-muted-foreground">
          <Music className="h-10 w-10 mx-auto mb-3 opacity-50" />
          <p>No anthems yet. Click "Upload Anthem" to add one.</p>
        </Card>
      ) : (
        <div className="grid gap-3">
          {items.map((a) => (
            <Card key={a.id} className="p-3 flex items-center gap-3">
              {a.cover_url ? (
                <img src={a.cover_url} alt={a.title} className="h-14 w-14 rounded object-cover" loading="lazy" />
              ) : (
                <div className="h-14 w-14 rounded bg-muted flex items-center justify-center">
                  <Music className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{a.title}</div>
                <div className="text-xs text-muted-foreground flex gap-2 flex-wrap mt-0.5">
                  <Badge variant="secondary" className="text-[10px]">{a.category}</Badge>
                  {a.tribe_or_kingdom && <span>{a.tribe_or_kingdom}</span>}
                  {a.language && <span>· {a.language}</span>}
                  <span>· {a.views ?? 0} views</span>
                </div>
              </div>
              <Button size="sm" variant="ghost" disabled={busyId === a.id || schoolUploadsLocked} onClick={() => togglePublish(a)}>
                {a.is_published ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
              </Button>
              <Button size="sm" variant="ghost" disabled={busyId === a.id || schoolUploadsLocked} onClick={() => remove(a.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Card>
          ))}
        </div>
      )}

      <UploadAnthemDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={load}
        forceCategory={schoolOnly ? "school" : undefined}
        defaultTribeOrKingdom={schoolName}
      />
    </div>
  );
}
