import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { StatCard } from "@/components/studio/StatCard";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import {
  Eye, Clock3, Users, Video, Radio, FileText, Download,
  Heart, MessageSquare, DollarSign, Wallet,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar,
} from "recharts";

function fmt(n?: number) {
  if (!n || n < 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

export default function StudioDashboard() {
  const { channel } = useStudioChannel();

  const { data, isLoading } = useQuery({
    queryKey: ["studio-dashboard", channel?.id],
    enabled: !!channel,
    queryFn: async () => {
      const ownerId = channel?.refId;
      const schoolId = channel?.type === "school" ? channel.refId : channel?.type === "teacher" ? channel.schoolId : null;

      // Videos: scope by school for school channel, by user_id+school for teacher, else user_id.
      const vidsQ = (() => {
        let q: any = supabase.from("videos").select("id, views_count, likes_count, comments_count, created_at, user_id, school_id");
        if (channel?.type === "school") q = q.eq("school_id", schoolId!);
        else if (channel?.type === "teacher") q = q.eq("school_id", schoolId!).eq("user_id", ownerId!);
        else q = q.eq("user_id", ownerId!);
        return q;
      })();

      // Resources: for school channels, scope by school owner_id; else uploader_id.
      let resourceOwnerId = ownerId;
      if (channel?.type === "school") {
        const { data: sch } = await supabase.from("schools").select("owner_id").eq("id", channel.refId!).maybeSingle();
        resourceOwnerId = sch?.owner_id ?? ownerId;
      }
      const resQ = supabase.from("resources").select("id, created_at").or(`uploader_id.eq.${resourceOwnerId},uploaded_by_user_id.eq.${resourceOwnerId}`);

      const liveQ = supabase.from("live_sessions").select("id", { count: "exact", head: true }).eq("teacher_id", ownerId ?? "");
      const watchQ = supabase.from("video_watch_sessions").select("watched_seconds").eq("owner_id", ownerId ?? "");
      const followersQ = (() => {
        if (channel?.type === "school") return supabase.from("school_followers").select("id", { count: "exact", head: true }).eq("school_id", channel.refId!);
        if (channel?.type === "provider") return supabase.from("provider_followers").select("id", { count: "exact", head: true }).eq("provider_id", channel.refId!);
        return supabase.from("followers").select("id", { count: "exact", head: true }).eq("following_id", ownerId ?? "");
      })();
      const downloadsQ = supabase.from("downloads").select("id, created_at, resource_id, resources!inner(uploader_id)").eq("resources.uploader_id", resourceOwnerId ?? "");

      const [vids, res, live, followers, downloads, watch] = await Promise.all([vidsQ, resQ, liveQ, followersQ, downloadsQ, watchQ]);


      const totalWatchSeconds = (watch.data ?? []).reduce((s: number, r: any) => s + (r.watched_seconds || 0), 0);


      const videos = vids.data ?? [];
      const resources = res.data ?? [];
      const dls = downloads.data ?? [];

      const totalViews = videos.reduce((s, v: any) => s + (v.views_count || 0), 0);
      const totalLikes = videos.reduce((s, v: any) => s + (v.likes_count || 0), 0);
      const totalComments = videos.reduce((s, v: any) => s + (v.comments_count || 0), 0);

      // Daily views over last 30 days — based on video_views table for this user's videos
      const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
      const videoIds = videos.map((v: any) => v.id);
      let viewsByDay: { date: string; views: number }[] = [];
      if (videoIds.length) {
        const { data: vv } = await supabase
          .from("video_views")
          .select("created_at")
          .in("video_id", videoIds)
          .gte("created_at", since);
        const m = new Map<string, number>();
        (vv ?? []).forEach((r: any) => {
          const d = r.created_at.slice(0, 10);
          m.set(d, (m.get(d) ?? 0) + 1);
        });
        for (let i = 29; i >= 0; i--) {
          const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
          viewsByDay.push({ date: d.slice(5), views: m.get(d) ?? 0 });
        }
      } else {
        for (let i = 29; i >= 0; i--) {
          const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
          viewsByDay.push({ date: d.slice(5), views: 0 });
        }
      }

      // Downloads trend (30d)
      const dlByDay = new Map<string, number>();
      dls.forEach((r: any) => {
        const d = (r.created_at as string).slice(0, 10);
        dlByDay.set(d, (dlByDay.get(d) ?? 0) + 1);
      });
      const downloadsByDay: { date: string; downloads: number }[] = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
        downloadsByDay.push({ date: d.slice(5), downloads: dlByDay.get(d) ?? 0 });
      }

      return {
        totalViews, totalLikes, totalComments,
        totalVideos: videos.length,
        totalResources: resources.length,
        liveSessions: live.count ?? 0,
        followers: followers.count ?? 0,
        downloads: dls.length,
        totalWatchSeconds,
        viewsByDay, downloadsByDay,
      };
    },
  });

  const s = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Studio Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Welcome back{channel ? `, ${channel.name}` : ""}. Here's how your channel is performing.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Total Views" value={fmt(s?.totalViews)} icon={Eye} accent="primary" />
        <StatCard label="Watch Time" value={s?.totalWatchSeconds ? `${Math.round(s.totalWatchSeconds / 60)}m` : "0m"} icon={Clock3} accent="violet" />
        <StatCard label="Followers" value={fmt(s?.followers)} icon={Users} accent="emerald" />
        <StatCard label="Total Videos" value={fmt(s?.totalVideos)} icon={Video} />
        <StatCard label="Live Sessions" value={fmt(s?.liveSessions)} icon={Radio} accent="rose" />
        <StatCard label="Resources" value={fmt(s?.totalResources)} icon={FileText} accent="amber" />
        <StatCard label="Downloads" value={fmt(s?.downloads)} icon={Download} accent="primary" />
        <StatCard label="Total Likes" value={fmt(s?.totalLikes)} icon={Heart} accent="rose" />
        <StatCard label="Comments" value={fmt(s?.totalComments)} icon={MessageSquare} accent="violet" />
        <StatCard label="Revenue" value="" icon={DollarSign} accent="emerald" comingSoon />
        <StatCard label="Pending Payouts" value="" icon={Wallet} accent="amber" comingSoon />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4">
          <div className="text-sm font-medium mb-3">Daily views — last 30 days</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s?.viewsByDay ?? []}>
                <defs>
                  <linearGradient id="vg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="views" stroke="hsl(var(--primary))" fill="url(#vg)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-sm font-medium mb-3">Downloads — last 30 days</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s?.downloadsByDay ?? []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="downloads" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {isLoading && <div className="text-xs text-muted-foreground">Loading analytics…</div>}
    </div>
  );
}
