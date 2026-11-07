import { Link, useNavigate } from "react-router-dom";
import {
  Users, Eye, Youtube, Download, Heart, UserPlus, ArrowUpRight, Upload, Plus,
  MessageSquare, Bookmark, Star, Clock, Radio, CalendarDays, Users2, TrendingUp,
  BarChart3, MapPin, Sparkles, PlayCircle, AlertCircle, RefreshCw, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sparkline, Donut, SEGMENT_COLORS } from "@/components/creator/charts";
import { useCreatorDashboard, useCreatorProfile } from "@/hooks/useCreatorDashboard";
import { useCreatorUpload, type CreatorUploadKind } from "@/components/creator/CreatorUploadProvider";
import { useCoursesEnabled } from "@/hooks/usePlatformFeatures";
import { cn } from "@/lib/utils";

const compact = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 1 : 1)}K`.replace(".0K", "K") : `${n}`;

const Card = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <section className={cn("rounded-2xl border border-border/70 bg-background shadow-sm", className)}>{children}</section>
);

const CardHead = ({ title, action }: { title: string; action?: { label: string; to: string } }) => (
  <div className="flex items-center justify-between border-b border-border/60 px-4 py-3 sm:px-5">
    <h2 className="text-sm font-semibold sm:text-base">{title}</h2>
    {action && (
      <Link to={action.to} className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
        {action.label} <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    )}
  </div>
);

const ErrorState = ({ onRetry }: { onRetry: () => void }) => (
  <div className="flex flex-col items-center gap-2 p-6 text-center">
    <AlertCircle className="h-6 w-6 text-destructive" />
    <p className="text-sm text-muted-foreground">Couldn't load this data.</p>
    <Button size="sm" variant="outline" onClick={onRetry}>
      <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry
    </Button>
  </div>
);

const EmptyState = ({ title, hint, action }: { title: string; hint: string; action?: { label: string; to?: string; onClick?: () => void } }) => (
  <div className="flex flex-col items-center gap-2 p-6 text-center">
    <Sparkles className="h-6 w-6 text-muted-foreground" />
    <p className="text-sm font-medium">{title}</p>
    <p className="max-w-xs text-xs text-muted-foreground">{hint}</p>
    {action && (
      action.onClick ? (
        <Button size="sm" className="mt-1" onClick={action.onClick}>{action.label}</Button>
      ) : (
        <Button size="sm" asChild className="mt-1">
          <Link to={action.to ?? "/creator"}>{action.label}</Link>
        </Button>
      )
    )}
  </div>
);

const Thumb = ({ src, label, badge, live }: { src?: string | null; label: string; badge?: string; live?: boolean }) => (
  <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-gradient-to-br from-primary/85 to-primary/60">
    {src ? (
      <img src={src} alt={label} loading="lazy" className="h-full w-full object-cover" />
    ) : (
      <span className="absolute inset-0 flex items-center justify-center p-3 text-center text-sm font-semibold uppercase leading-tight text-primary-foreground">
        {label}
      </span>
    )}
    {live && (
      <span className="absolute left-2 top-2 rounded bg-destructive px-1.5 py-0.5 text-[10px] font-bold uppercase text-destructive-foreground">
        Live
      </span>
    )}
    {badge && (
      <span className="absolute bottom-2 right-2 rounded bg-foreground/80 px-1.5 py-0.5 text-[10px] font-semibold text-background">
        {badge}
      </span>
    )}
  </div>
);

const Metric = ({ icon: Icon, value, tone }: { icon: any; value: string; tone?: string }) => (
  <span className="flex items-center gap-1 text-xs text-muted-foreground">
    <Icon className={cn("h-3.5 w-3.5", tone)} /> {value}
  </span>
);

const duration = (s?: number | null) => {
  if (!s) return undefined;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
};

const CreatorDashboard = () => {
  const navigate = useNavigate();
  const { data: profile } = useCreatorProfile();
  const { overview, upcomingLive, engagement } = useCreatorDashboard();
  const upload = useCreatorUpload();
  const { enabled: coursesEnabled } = useCoursesEnabled();
  const openUpload = (kind: CreatorUploadKind) => upload?.open(kind);
  const d = overview.data;
  const s = d?.stats;
  const e = engagement.data;
  // Live totals from the engagement endpoint win over the slower overview snapshot.
  const videoViews = e ? Number(e.video_views) : s?.videoViews;
  const contentViews = e ? Number(e.video_views) + Number(e.resource_views) : s?.contentViews;
  const bookmarks = e ? Number(e.video_bookmarks) + Number(e.resource_bookmarks) : undefined;
  const live = (kind: "videos" | "resources", id?: string) => (id && e ? e[kind]?.[id] : undefined);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const statCards = [
    { label: "Followers", icon: Users, value: s ? s.followers.toLocaleString() : "—", trend: s?.followersTrend, extra: s ? `+${s.newFollowers}` : "", series: s?.series.followers, color: "hsl(var(--primary))" },
    { label: "Content Views", icon: Eye, value: contentViews != null ? compact(contentViews) : "—", trend: null, series: s?.series.contentViews, color: "hsl(221 83% 53%)" },
    { label: "Video Views", icon: Youtube, value: videoViews != null ? compact(videoViews) : "—", trend: null, series: s?.series.videoViews, color: "hsl(0 84% 60%)" },
    { label: "Bookmarks", icon: Bookmark, value: bookmarks != null ? compact(bookmarks) : "—", trend: null, series: undefined, color: "hsl(262 83% 58%)" },
    { label: "Resource Downloads", icon: Download, value: s ? compact(s.downloads) : "—", trend: null, series: s?.series.downloads, color: "hsl(190 90% 45%)" },
    { label: "Engagement Rate", icon: Heart, value: s ? `${s.engagementRate.toFixed(1)}%` : "—", trend: null, series: s?.series.engagement, color: "hsl(38 92% 50%)" },
    { label: "New Followers", icon: UserPlus, value: s ? `+${s.newFollowers}` : "—", trend: s?.followersTrend, series: s?.series.newFollowers, color: "hsl(160 84% 39%)" },
  ];

  const levels = (d?.audienceLevels ?? []).map((x, i) => ({ ...x, color: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }));
  const typeTotal = (d?.audienceType ?? []).reduce((a, b) => a + b.value, 0) || 1;

  const insights: string[] = [];
  if (d) {
    const topSubject = d.videos[0]?.subject || d.resources[0]?.subject;
    if (topSubject) insights.push(`Your ${topSubject} content is currently your best performing category.`);
    if (d.topResource) insights.push(`"${d.topResource.title}" is your most downloaded resource.`);
    if (d.videos.length) insights.push(`You have published ${d.videos.length} video${d.videos.length > 1 ? "s" : ""} so far.`);
    if (d.liveSummary.total) insights.push(`You hosted ${d.liveSummary.total} live lesson(s) in the last 30 days.`);
  }

  const opportunities = [
    { text: "Publish a new revision resource for your top class.", upload: "resource" as const },
    { text: "Record a short 5–7 minute explainer video.", upload: "video" as const },
    { text: "Schedule a live Q&A session before exams.", to: "/go-live" },
    { text: "Share your public profile to grow your followers.", to: profile?.id ? `/profile/${profile.id}` : "/profile" },
  ];

  return (
    <div className="space-y-4">
      {/* Welcome */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {greeting}, {profile?.first_name || "Creator"}! 👋
          </h1>
          <p className="text-sm text-muted-foreground">Here's what's happening with your educational content.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => openUpload("resource")}>
            <Upload className="mr-1.5 h-4 w-4" /> Upload Content
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button>
                <Plus className="mr-1.5 h-4 w-4" /> Create New
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openUpload("video")}>New video</DropdownMenuItem>
              <DropdownMenuItem onClick={() => openUpload("resource")}>New resource</DropdownMenuItem>
              {coursesEnabled && <DropdownMenuItem onClick={() => openUpload("course")}>New course</DropdownMenuItem>}
              <DropdownMenuItem onClick={() => navigate("/go-live")}>New live lesson</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
        {statCards.map((c) => (
          <Card key={c.label} className="p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted">
                <c.icon className="h-3.5 w-3.5" style={{ color: c.color }} />
              </span>
              <span className="truncate">{c.label}</span>
            </div>
            {overview.isLoading ? (
              <Skeleton className="mt-3 h-7 w-20" />
            ) : (
              <p className="mt-2 text-2xl font-bold tracking-tight">{c.value}</p>
            )}
            <div className="mt-2 flex items-end justify-between gap-2">
              <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                {c.trend != null && (
                  <>
                    <TrendingUp className="h-3 w-3" /> {c.trend >= 0 ? "↑" : "↓"} {Math.abs(c.trend).toFixed(1)}%
                  </>
                )}
              </span>
              {c.series && <Sparkline data={c.series} color={c.color} className="h-7 w-16" />}
            </div>
          </Card>
        ))}
      </div>

      {/* Content performance + Audience */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card>
          <CardHead title="Content Performance" />
          {overview.isError ? (
            <ErrorState onRetry={() => overview.refetch()} />
          ) : overview.isLoading ? (
            <div className="grid gap-4 p-4 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="aspect-video w-full rounded-xl" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : !d?.topVideo && !d?.topResource && !d?.topLive ? (
            <EmptyState
              title="No content yet"
              hint="Upload your first educational resource to start building your audience."
              action={{ label: "Upload content", onClick: () => openUpload("resource") }}
            />
          ) : (
            <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {d?.topVideo && (
                <div className="space-y-2 border-border/60 sm:border-r sm:pr-4 sm:last:border-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Top Video</p>
                  <Thumb src={d.topVideo.thumbnail_url} label={d.topVideo.title} badge={duration(d.topVideo.duration_seconds)} />
                  <p className="truncate text-sm font-semibold">{d.topVideo.title}</p>
                  <div className="flex flex-wrap gap-3">
                    <Metric icon={Eye} value={compact(live("videos", d.topVideo.id)?.views ?? d.topVideo.views_count ?? 0)} />
                    <Metric icon={Heart} value={compact(d.topVideo.likes_count || 0)} tone="text-rose-500" />
                    <Metric icon={MessageSquare} value={compact(d.topVideo.comments_count || 0)} />
                    <Metric icon={Bookmark} value={compact(live("videos", d.topVideo.id)?.bookmarks ?? d.topVideo.bookmarks_count ?? 0)} />
                  </div>
                </div>
              )}
              {d?.topResource && (
                <div className="space-y-2 border-border/60 lg:border-r lg:pr-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Top Resource</p>
                  <Thumb label={d.topResource.title} />
                  <p className="truncate text-sm font-semibold">{d.topResource.title}</p>
                  <div className="flex flex-wrap gap-3">
                    <Metric icon={Download} value={compact(d.topResource.download_count || 0)} />
                    <Metric icon={Eye} value={compact(live("resources", d.topResource.id)?.views ?? d.topResource.preview_count ?? 0)} />
                    <Metric icon={Bookmark} value={compact(live("resources", d.topResource.id)?.bookmarks ?? 0)} />
                    <Metric icon={Star} value={compact(d.topResource.like_count || 0)} tone="text-amber-500" />
                  </div>
                </div>
              )}
              {d?.topLive && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Top Live Lesson</p>
                  <Thumb label={d.topLive.title} live />
                  <p className="truncate text-sm font-semibold">{d.topLive.title}</p>
                  <div className="flex flex-wrap gap-3">
                    <Metric icon={Users2} value={compact(d.topLive.viewer_count || 0)} />
                    <Metric icon={Radio} value={d.topLive.is_active ? "Live" : "Ended"} />
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHead title="Audience Overview" />
            {overview.isError ? (
              <ErrorState onRetry={() => overview.refetch()} />
            ) : overview.isLoading ? (
              <div className="flex gap-4 p-4">
                <Skeleton className="h-40 w-40 rounded-full" />
                <div className="flex-1 space-y-2">
                  {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}
                </div>
              </div>
            ) : !d?.stats.followers ? (
              <EmptyState title="No followers yet" hint="Publish content and share your profile to start growing an audience." />
            ) : (
              <div className="grid gap-4 p-4 lg:grid-cols-[auto_minmax(0,1fr)]">
                <div className="flex items-center gap-4">
                  <Donut
                    segments={levels.map((l) => ({ label: l.label, value: l.value, color: l.color }))}
                    total={d.stats.followers}
                    caption="Total Followers"
                    size={160}
                  />
                  <ul className="space-y-1.5">
                    {levels.map((l) => (
                      <li key={l.label} className="flex items-center gap-2 text-xs">
                        <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />
                        <span className="max-w-[110px] truncate capitalize">{l.label.replace(/_/g, " ")}</span>
                        <span className="ml-auto font-medium text-muted-foreground">
                          {Math.round((l.value / d.stats.followers) * 100)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-border/60 p-3">
                  <p className="mb-2 text-xs font-semibold">Audience Type</p>
                  <div className="space-y-2.5">
                    {(d.audienceType ?? []).slice(0, 4).map((t, i) => {
                      const pct = Math.round((t.value / typeTotal) * 100);
                      return (
                        <div key={t.label}>
                          <div className="flex justify-between text-[11px]">
                            <span className="capitalize">{t.label.replace(/_/g, " ")}</span>
                            <span className="font-medium">{pct}%</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-muted">
                            <div
                              className="h-1.5 rounded-full"
                              style={{ width: `${pct}%`, background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="p-4">
              <p className="text-xs font-semibold text-muted-foreground">Recent Viewership</p>
              <div className="mt-1 flex items-end justify-between gap-2">
                <div>
                  <p className="text-xl font-bold">{s ? compact(s.series.contentViews.slice(-7).reduce((a, b) => a + b, 0)) : "—"}</p>
                  <p className="text-[11px] text-muted-foreground">Views this week</p>
                </div>
                <Sparkline data={s?.series.contentViews ?? [0, 0]} color="hsl(262 83% 58%)" className="h-8 w-24" />
              </div>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold text-muted-foreground">Live Views (30d)</p>
              <div className="mt-1 flex items-end justify-between gap-2">
                <div>
                  <p className="text-xl font-bold">{d ? compact(d.liveSummary.views) : "—"}</p>
                  <p className="text-[11px] text-muted-foreground">{d?.liveSummary.total ?? 0} sessions</p>
                </div>
                <Sparkline data={s?.series.videoViews ?? [0, 0]} color="hsl(160 84% 39%)" className="h-8 w-24" />
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHead title="Content Insights" />
          {overview.isLoading ? (
            <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : insights.length === 0 ? (
            <EmptyState title="No insights yet" hint="Insights appear once your content starts getting views." />
          ) : (
            <ul className="space-y-3 p-4">
              {insights.slice(0, 4).map((t, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: `${SEGMENT_COLORS[i % SEGMENT_COLORS.length]}22` }}
                  >
                    {[<BarChart3 key="a" className="h-4 w-4" />, <Users key="b" className="h-4 w-4" />, <Heart key="c" className="h-4 w-4" />, <MapPin key="d" className="h-4 w-4" />][i % 4]}
                  </span>
                  <span className="text-muted-foreground">{t}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead title="Content Opportunities" />
          <ul className="p-2">
            {opportunities.map((o) => (
              <li key={o.text}>
                {"upload" in o && o.upload ? (
                  <button
                    type="button"
                    onClick={() => openUpload(o.upload)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-muted"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span className="flex-1 text-muted-foreground">{o.text}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                ) : (
                  <Link
                    to={(o as { to: string }).to}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-muted"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span className="flex-1 text-muted-foreground">{o.text}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHead title="Upcoming Live Lesson" action={{ label: "View all", to: "/creator/live" }} />
          {upcomingLive.isLoading ? (
            <div className="space-y-3 p-4"><Skeleton className="aspect-video w-full rounded-xl" /><Skeleton className="h-4 w-2/3" /></div>
          ) : !upcomingLive.data ? (
            <EmptyState
              title="No upcoming live lesson"
              hint="Schedule a live lesson to engage your learners in real time."
              action={{ label: "Go live", to: "/go-live" }}
            />
          ) : (
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Thumb label={upcomingLive.data.title} badge="Upcoming" />
                <p className="text-sm font-semibold">{upcomingLive.data.title}</p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {new Date(upcomingLive.data.scheduled_for).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {new Date(upcomingLive.data.scheduled_for).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} (EAT)
                </p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users2 className="h-3.5 w-3.5" /> {upcomingLive.data.class_level?.replace(/_/g, " ")}
                </p>
                <Button size="sm" variant="outline" asChild className="mt-1">
                  <Link to="/creator/live">Manage Live Lesson</Link>
                </Button>
              </div>
              <div className="rounded-xl border border-border/60 p-3">
                <p className="mb-2 text-[11px] font-semibold text-muted-foreground">Live Summary (Last 30 Days)</p>
                <ul className="space-y-2.5 text-sm">
                  <li className="flex items-center gap-2"><PlayCircle className="h-4 w-4 text-destructive" /><span className="text-muted-foreground">Total Lives</span><span className="ml-auto font-semibold">{d?.liveSummary.total ?? 0}</span></li>
                  <li className="flex items-center gap-2"><Eye className="h-4 w-4 text-primary" /><span className="text-muted-foreground">Total Views</span><span className="ml-auto font-semibold">{compact(d?.liveSummary.views ?? 0)}</span></li>
                  <li className="flex items-center gap-2"><Users2 className="h-4 w-4 text-emerald-600" /><span className="text-muted-foreground">Peak Viewers</span><span className="ml-auto font-semibold">{d?.liveSummary.peak ?? 0}</span></li>
                </ul>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default CreatorDashboard;
