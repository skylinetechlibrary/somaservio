import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Card } from "@/components/ui/card";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

export default function StudioAnalytics() {
  const { channel } = useStudioChannel();
  const ownerId = channel?.refId;
  const { data } = useQuery({
    queryKey: ["studio-analytics", ownerId],
    enabled: !!ownerId,
    queryFn: async () => {
      const { data: vids } = await supabase.from("videos").select("id,title,views_count,subject,class_level,education_level").eq("user_id", ownerId!);
      const { data: res } = await supabase.from("resources").select("id,title,subject,class_levels").or(`uploader_id.eq.${ownerId},uploaded_by_user_id.eq.${ownerId}`);
      const topVideos = [...(vids ?? [])].sort((a: any, b: any) => (b.views_count ?? 0) - (a.views_count ?? 0)).slice(0, 8);
      const subjectMap = new Map<string, number>();
      (vids ?? []).forEach((v: any) => v.subject && subjectMap.set(v.subject, (subjectMap.get(v.subject) ?? 0) + (v.views_count ?? 0)));
      const subjects = Array.from(subjectMap.entries()).map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views).slice(0, 8);
      return { topVideos, subjects, totalResources: res?.length ?? 0 };
    },
  });

  const Placeholder = ({ title }: { title: string }) => (
    <Card className="p-5">
      <div className="font-medium">{title}</div>
      <p className="text-xs text-muted-foreground mt-1">Tracking infrastructure ships in Phase 2.</p>
    </Card>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-sm text-muted-foreground">Real numbers from your channel. Placeholders mean data isn't tracked yet — we'll never fake metrics.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4">
          <div className="text-sm font-medium mb-3">Most viewed videos</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.topVideos ?? []} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis dataKey="title" type="category" tick={{ fontSize: 10 }} width={120} />
                <Tooltip />
                <Bar dataKey="views_count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-sm font-medium mb-3">Popular subjects</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.subjects ?? []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="views" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Placeholder title="Watch time" />
        <Placeholder title="Completion rate" />
        <Placeholder title="Audience retention" />
        <Placeholder title="Traffic sources" />
        <Placeholder title="Device types" />
        <Placeholder title="Countries" />
      </div>
    </div>
  );
}
