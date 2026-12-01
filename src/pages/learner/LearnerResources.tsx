import { useNavigationState } from '@/hooks/useNavigationState';
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { useLearnerContent, type LearnerResourceItem } from "@/hooks/useLearnerContent";
import { PageHeading } from "@/components/learner/shared";
import LearnerResourceGrid from "@/components/learner/LearnerResourceGrid";

const LearnerResources = () => {
  const { mySubjects, userId } = useLearnerContext();
  const { loading, schoolResources, teacherResources, recommended } = useLearnerContent();
  const [tab, setTab] = useNavigationState("learner.resources.tab", "teachers");
  const [q, setQ] = useNavigationState("pages/learner/LearnerResources.tsx.q", "");
  const [subject, setSubject] = useNavigationState("pages/learner/LearnerResources.tsx.subject", "all");
  const [type, setType] = useNavigationState("pages/learner/LearnerResources.tsx.type", "all");
  const [saved, setSaved] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!userId) return;
    let active = true;
    supabase.from("saved_resources").select("resource_id").eq("user_id", userId).then(({ data }) => {
      if (active) setSaved(new Set((data || []).map((r: any) => r.resource_id)));
    });
    return () => { active = false; };
  }, [userId]);

  const toggleSave = async (item: LearnerResourceItem) => {
    if (!userId || item.bucket !== "library-resources") return;
    if (saved.has(item.id)) {
      const { error } = await supabase.from("saved_resources").delete().eq("user_id", userId).eq("resource_id", item.id);
      if (error) { toast.error("Could not update saved resources"); throw error; }
      setSaved((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
      toast.success("Removed from saved");
    } else {
      const { error } = await supabase.from("saved_resources").insert({ user_id: userId, resource_id: item.id });
      if (error && error.code !== "23505") { toast.error("Could not update saved resources"); throw error; }
      setSaved((prev) => new Set(prev).add(item.id));
      toast.success("Resource saved");
    }
  };

  const types = useMemo(() => {
    const all = [...schoolResources, ...teacherResources, ...recommended].map((r) => r.resource_type);
    return Array.from(new Set(all)).sort();
  }, [schoolResources, teacherResources, recommended]);

  const filter = (items: LearnerResourceItem[]) =>
    items.filter((r) =>
      (!q || r.title.toLowerCase().includes(q.toLowerCase())) &&
      (subject === "all" || (r.subject || "").toLowerCase() === subject.toLowerCase()) &&
      (type === "all" || r.resource_type === type),
    );

  return (
    <div>
      <PageHeading title="Resources" subtitle="Notes, past papers and materials shared with your class" />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search resources" className="rounded-xl pl-9" />
        </div>
        <Select value={subject} onValueChange={setSubject}>
          <SelectTrigger className="w-full rounded-xl sm:w-44"><SelectValue placeholder="Subject" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All subjects</SelectItem>
            {mySubjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-full rounded-xl sm:w-44"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {types.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, " ")}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4 flex w-full rounded-xl sm:inline-flex sm:w-auto">
          <TabsTrigger value="teachers" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">Teachers</TabsTrigger>
          <TabsTrigger value="school" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">School</TabsTrigger>
          <TabsTrigger value="recommended" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">Recommended</TabsTrigger>
        </TabsList>
        <TabsContent value="teachers">
          <LearnerResourceGrid items={filter(teacherResources)} loading={loading} savedIds={saved} onToggleSave={toggleSave}
            emptyTitle="No teacher uploads yet" emptyHint="Materials uploaded by your teachers appear here." />
        </TabsContent>
        <TabsContent value="school">
          <LearnerResourceGrid items={filter(schoolResources)} loading={loading} savedIds={saved} onToggleSave={toggleSave}
            emptyTitle="No school uploads yet" emptyHint="Materials published by school administration appear here." />
        </TabsContent>
        <TabsContent value="recommended">
          <LearnerResourceGrid items={filter(recommended)} loading={loading} savedIds={saved} onToggleSave={toggleSave}
            emptyTitle="No recommendations yet" emptyHint="Add extra classes or subjects in Settings to widen recommendations." />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default LearnerResources;
