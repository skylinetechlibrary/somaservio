import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { PageHeading, SectionCard } from "@/components/learner/shared";
import LearnerResourceGrid from "@/components/learner/LearnerResourceGrid";
import type { LearnerResourceItem } from "@/hooks/useLearnerContent";

const LearnerDownloads = () => {
  const { userId } = useLearnerContext();
  const [items, setItems] = useState<LearnerResourceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      setLoading(true);
      const { data } = await (supabase as any)
        .from("downloads")
        .select("downloaded_at, resources:resource_id (id, title, subject, resource_type, class_level, term, topic, file_path, file_type, file_size, download_count, created_at, source_name, owner_user_id)")
        .eq("user_id", userId)
        .order("downloaded_at", { ascending: false })
        .limit(100);
      if (!alive) return;
      const seen = new Set<string>();
      const rows: LearnerResourceItem[] = ((data as any[]) || [])
        .map((d) => d.resources)
        .filter((r) => r && !seen.has(r.id) && seen.add(r.id))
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
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [userId]);

  const count = useMemo(() => items.length, [items]);

  return (
    <div>
      <PageHeading title="Downloads" subtitle={`${count} file${count === 1 ? "" : "s"} you have downloaded`} />
      <SectionCard>
        <LearnerResourceGrid
          items={items}
          loading={loading}
          emptyTitle="No downloads yet"
          emptyHint="Files you download from the library appear here for quick access."
        />
      </SectionCard>
    </div>
  );
};

export default LearnerDownloads;
