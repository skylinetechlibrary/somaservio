import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Card } from "@/components/ui/card";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend } from "recharts";

const COLORS = ["hsl(var(--primary))", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4"];

function fmtMin(seconds: number) {
  if (!seconds) return "0m";
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export default function StudioAnalytics() {
  const { channel, scopeOwnerId } = useStudioChannel();
  const isPersonal = channel?.type === "personal";

  const { data, isLoading } = useQuery({
    queryKey: ["studio-analytics-v2", scopeOwnerId, channel?.type],
    enabled: !!scopeOwnerId,
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const [eventsRes, vidsRes, watchRes] = await Promise.all([
        supabase.from("content_events")
          .select("event_type,content_type,content_id,device,os,browser,country,referrer,seconds,created_at")
          .eq("owner_id", scopeOwnerId!)
          .gte("created_at", since)
          .limit(5000),
        supabase.from("videos").select("id,title,views_count,subject").eq("user_id", scopeOwnerId!),
        supabase.from("video_watch_sessions").select("watched_seconds,duration_seconds,completed,created_at,video_id")
          .eq("owner_id", scopeOwnerId!)
          .gte("created_at", since)
          .limit(5000),
      ]);

      const events = eventsRes.data ?? [];
      const watch = watchRes.data ?? [];
      const vids = vidsRes.data ?? [];

      const byEvent = (t: string) => events.filter((e: any) => e.event_type === t);

      const totalViews = byEvent("view").length;
      const totalCompletes = byEvent("complete").length;
      const totalWatchSeconds = watch.reduce((s: number, r: any) => s + (r.watched_seconds || 0), 0);
      const completionRate = totalViews ? Math.round((totalCompletes / totalViews) * 100) : 0;
      const avgViewDuration = watch.length ? Math.round(totalWatchSeconds / watch.length) : 0;

      // Retention curve: bucketed % completion of each watch session
      const buckets = new Array(10).fill(0);
      let bucketTotal = 0;
      watch.forEach((r: any) => {
        if (!r.duration_seconds) return;
        const pct = Math.min(1, r.watched_seconds / r.duration_seconds);
        const idx = Math.min(9, Math.floor(pct * 10));
        for (let i = 0; i <= idx; i++) buckets[i] += 1;
        bucketTotal += 1;
      });
      const retention = buckets.map((c, i) => ({ pct: `${i * 10}%`, viewers: bucketTotal ? Math.round((c / bucketTotal) * 100) : 0 }));

      const bucketBy = (key: "device" | "os" | "browser" | "country") => {
        const m = new Map<string, number>();
        events.forEach((e: any) => { const v = e[key] || "unknown"; m.set(v, (m.get(v) ?? 0) + 1); });
        return Array.from(m.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
      };

      const refMap = new Map<string, number>();
      events.forEach((e: any) => {
        let host = "Direct";
        if (e.referrer) { try { host = new URL(e.referrer).hostname.replace(/^www\./, ""); } catch { /* ignore */ } }
        refMap.set(host, (refMap.get(host) ?? 0) + 1);
      });
      const traffic = Array.from(refMap.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);

      // Top videos
      const viewByVideo = new Map<string, number>();
      byEvent("view").forEach((e: any) => viewByVideo.set(e.content_id, (viewByVideo.get(e.content_id) ?? 0) + 1));
      const titleMap = new Map(vids.map((v: any) => [v.id, v.title]));
      const topVideos = Array.from(viewByVideo.entries())
        .map(([id, views]) => ({ title: titleMap.get(id) || id.slice(0, 8), views }))
        .sort((a, b) => b.views - a.views).slice(0, 8);

      return { totalViews, totalCompletes, totalWatchSeconds, completionRate, avgViewDuration, retention,
        devices: bucketBy("device"), os: bucketBy("os"), browsers: bucketBy("browser"), countries: bucketBy("country"),
        traffic, topVideos };
    },
  });

  const empty = useMemo(() => (!data || data.totalViews === 0), [data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Real numbers from your channel over the last 30 days. New events flow in as viewers watch and download.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Views (30d)</div>
          <div className="text-2xl font-bold mt-1">{data?.totalViews ?? 0}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Watch time</div>
          <div className="text-2xl font-bold mt-1">{fmtMin(data?.totalWatchSeconds ?? 0)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Avg view duration</div>
          <div className="text-2xl font-bold mt-1">{fmtMin(data?.avgViewDuration ?? 0)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Completion rate</div>
          <div className="text-2xl font-bold mt-1">{data?.completionRate ?? 0}%</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4">
          <div className="text-sm font-medium mb-3">Audience retention</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.retention ?? []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="pct" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} unit="%" />
                <Tooltip />
                <Line type="monotone" dataKey="viewers" stroke="hsl(var(--primary))" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-sm font-medium mb-3">Most viewed videos</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.topVideos ?? []} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis dataKey="title" type="category" tick={{ fontSize: 10 }} width={140} />
                <Tooltip />
                <Bar dataKey="views" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {([
          ["Devices", data?.devices ?? []],
          ["Operating systems", data?.os ?? []],
          ["Browsers", data?.browsers ?? []],
          ["Top countries", data?.countries ?? []],
        ] as const).map(([label, rows]) => (
          <Card key={label} className="p-4">
            <div className="text-sm font-medium mb-3">{label}</div>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={rows as any[]} dataKey="value" nameKey="name" innerRadius={30} outerRadius={60}>
                    {(rows as any[]).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <div className="text-sm font-medium mb-3">Traffic sources</div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.traffic ?? []}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {empty && !isLoading && (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          No analytics data yet. As viewers interact with your content, charts will populate within a few minutes.
        </Card>
      )}
      {!isPersonal && (
        <p className="text-xs text-muted-foreground">
          Showing analytics for your {channel?.type.replace("_", " ")} channel.
        </p>
      )}
    </div>
  );
}
