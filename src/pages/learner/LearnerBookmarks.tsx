import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { PageHeading, SectionCard } from "@/components/learner/shared";
import LearnerResourceGrid from "@/components/learner/LearnerResourceGrid";
import type { LearnerResourceItem } from "@/hooks/useLearnerContent";

const LearnerBookmarks = () => {
  const { userId } = useLearnerContext();
  const [items, setItems] = useState<LearnerResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const load = async () => {
    if (!userId) return;
    setLoading(true);
    const { data } = await (supabase as any)
      .from("saved_resources")
      .select("resource_id, resources:resource_id (id, title, subject, resource_type, class_level, term, topic, file_path, file_type, file_size, download_count, created_at, source_name, owner_user_id)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    const rows: LearnerResourceItem[] = ((data as any[]) || [])
      .map((d) => d.resources)
      .filter(Boolean)
      .map((r: any) => ({
        id: r.id,
        title: r.title,
        subject: r.subject,
        resource_type: r.resource_type,
        class_name: null,
        class_level: r.class_level,
        term: r.term,
        topic: r.topic,
        file_path: r.file_path,
        file_type: r.file_type,
        file_size: r.file_size,
        download_count: r.download_count || 0,
        created_at: r.created_at,
        uploader_id: r.owner_user_id,
        uploader_name: r.source_name || "SOMA KONNECT",
        bucket: "library-resources" as const,
        source: "library" as const,
        source_name: r.source_name,
      }));
    setItems(rows);
    setSaved(new Set(rows.map((r) => r.id)));
    setLoading(false);
  };

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [userId]);

  const toggleSave = async (item: LearnerResourceItem) => {
    if (!userId) return;
    const { error } = await supabase.from("saved_resources").delete().eq("user_id", userId).eq("resource_id", item.id);
    if (error) throw error;
    setItems((prev) => prev.filter((r) => r.id !== item.id));
    setSaved((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
  };

  return (
    <div>
      <PageHeading title="Bookmarks" subtitle="Resources you saved for later" />
      <SectionCard>
        <LearnerResourceGrid
          items={items}
          loading={loading}
          savedIds={saved}
          onToggleSave={toggleSave}
          emptyTitle="No bookmarks yet"
          emptyHint="Tap the bookmark icon on any resource to save it here."
        />
      </SectionCard>
    </div>
  );
};

export default LearnerBookmarks;
