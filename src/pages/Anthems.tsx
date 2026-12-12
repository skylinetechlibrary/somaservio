import { useNavigationState } from '@/hooks/useNavigationState';
import Seo from "@/components/seo/Seo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAnthems, useUserAnthemFlags, toggleAnthemLike, toggleAnthemSave, ANTHEM_CATEGORIES, type Anthem } from "@/hooks/useAnthems";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import {
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Heart, Bookmark, Forward as Share2, Download,
  Search, Music, Volume2, VolumeX, Loader2, ArrowLeft, Check, ChevronDown,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  offlineAnthemIds, saveAnthemOffline, removeAnthemOffline, offlineAudioUrl,
} from "@/lib/anthem-offline";

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : `${n ?? 0}`);
const fmtTime = (s: number) => {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

type StatKey = "views" | "likes_count" | "shares_count" | "downloads_count" | "saves_count";
type Overrides = Record<string, Partial<Record<StatKey, number>>>;

/** Animated bars shown while a track is playing. */
const Waves = ({ active, className }: { active: boolean; className?: string }) => (
  <div className={cn("flex items-end gap-[2px] h-4", className)} aria-hidden>
    {[0, 1, 2, 3, 4].map((i) => (
      <span
        key={i}
        className={cn("w-[3px] rounded-full bg-amber-400", active ? "animate-anthem-wave" : "h-1 opacity-40")}
        style={active ? { animationDelay: `${i * 120}ms` } : undefined}
      />
    ))}
  </div>
);

export default function AnthemsPage() {
  const [category, setCategory] = useNavigationState("pages/Anthems.tsx.category", "all");
  const [search, setSearch] = useNavigationState("pages/Anthems.tsx.search", "");
  const { anthems, loading } = useAnthems(category, search);
  const { isAdmin } = useUserRole();
  const isMobile = useIsMobile();
  const [, setUploadOpen] = useState(false);

  const [overrides, setOverrides] = useState<Overrides>({});
  const bump = (id: string, key: StatKey, base: number, delta: number) =>
    setOverrides((o) => ({ ...o, [id]: { ...o[id], [key]: (o[id]?.[key] ?? base) + delta } }));
  const stat = useCallback(
    (a: Anthem, key: StatKey) => overrides[a.id]?.[key] ?? ((a as any)[key] ?? 0),
    [overrides]
  );

  // Offline library
  const [offline, setOffline] = useState<Set<string>>(() => offlineAnthemIds());
  const [showDownloads, setShowDownloads] = useNavigationState("pages/Anthems.tsx.showDownloads", false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const listSource = useMemo(
    () => (showDownloads ? anthems.filter((a) => offline.has(a.id)) : anthems),
    [anthems, showDownloads, offline]
  );

  const trending = useMemo(() => [...anthems].sort((a, b) => b.views - a.views).slice(0, 8), [anthems]);

  // Player state
  const [currentId, setCurrentId] = useState<string | null>(null);
  const current = useMemo(() => anthems.find((a) => a.id === currentId) ?? null, [anthems, currentId]);
  const currentIdx = useMemo(() => anthems.findIndex((a) => a.id === currentId), [anthems, currentId]);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [mobilePlayerOpen, setMobilePlayerOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  // Comments
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState("");

  const ids = useMemo(() => anthems.map((a) => a.id), [anthems]);
  const { liked, saved, setLiked, setSaved } = useUserAnthemFlags(ids);

  // Load comments + count a play when the track changes
  useEffect(() => {
    if (!current) { setComments([]); return; }
    (async () => {
      const { data } = await (supabase as any)
        .from("anthem_comments").select("id,body,created_at,user_id").eq("anthem_id", current.id)
        .order("created_at", { ascending: false }).limit(50);
      setComments(data ?? []);
    })();
    bump(current.id, "views", current.views ?? 0, 1);
    (supabase as any).rpc("increment_anthem_stat", { _anthem_id: current.id, _stat: "view" }).then(() => {});
  }, [current?.id]);

  // Assign the source only on play — prefer the offline copy when available.
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !current || !playing) return;
    let cancelled = false;
    (async () => {
      const cached = await offlineAudioUrl(current.audio_url);
      if (cancelled) return;
      const src = cached ?? current.audio_url;
      if (a.dataset.trackId !== current.id) {
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = cached;
        a.src = src;
        a.dataset.trackId = current.id;
      }
      a.volume = volume;
      a.play().catch(() => setPlaying(false));
    })();
    return () => { cancelled = true; };
  }, [current?.id, playing]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!playing) a.pause();
  }, [playing]);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);

  const playAt = (idx: number) => {
    const a = anthems[idx];
    if (!a) return;
    if (a.id === currentId) { setPlaying((p) => !p); return; }
    setCurrentId(a.id);
    setPlaying(true);
  };
  const playAnthem = (a: Anthem) => {
    playAt(anthems.findIndex((x) => x.id === a.id));
    if (isMobile) setMobilePlayerOpen(true);
  };

  const onNext = () => {
    if (anthems.length === 0) return;
    const next = shuffle ? Math.floor(Math.random() * anthems.length) : (currentIdx + 1) % anthems.length;
    setCurrentId(anthems[next].id); setPlaying(true);
  };
  const onPrev = () => {
    if (anthems.length === 0) return;
    const prev = currentIdx <= 0 ? anthems.length - 1 : currentIdx - 1;
    setCurrentId(anthems[prev].id); setPlaying(true);
  };

  const handleLike = async (a: Anthem) => {
    const wasLiked = liked.has(a.id);
    const ok = await toggleAnthemLike(a.id, wasLiked);
    if (ok === false && !wasLiked) { toast.error("Sign in to like"); return; }
    const s = new Set(liked); wasLiked ? s.delete(a.id) : s.add(a.id); setLiked(s);
    bump(a.id, "likes_count", a.likes_count ?? 0, wasLiked ? -1 : 1);
  };

  const handleSave = async (a: Anthem) => {
    const wasSaved = saved.has(a.id);
    const ok = await toggleAnthemSave(a.id, wasSaved);
    if (ok === false && !wasSaved) { toast.error("Sign in to save"); return; }
    const s = new Set(saved); wasSaved ? s.delete(a.id) : s.add(a.id); setSaved(s);
    bump(a.id, "saves_count", (a as any).saves_count ?? 0, wasSaved ? -1 : 1);
    toast.success(wasSaved ? "Removed from saved" : "Saved");
  };

  const handleShare = async (a: Anthem) => {
    const url = `${window.location.origin}/anthems?id=${a.id}`;
    try {
      if (navigator.share) await navigator.share({ title: a.title, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    } catch { return; }
    bump(a.id, "shares_count", (a as any).shares_count ?? 0, 1);
    (supabase as any).rpc("increment_anthem_stat", { _anthem_id: a.id, _stat: "share" }).then(() => {});
  };

  /** Downloads keep the anthem inside the app for offline playback. */
  const handleDownload = async (a: Anthem) => {
    if (offline.has(a.id)) {
      await removeAnthemOffline(a.id);
      setOffline(offlineAnthemIds());
      toast.success("Removed from offline anthems");
      return;
    }
    setDownloading(a.id);
    try {
      await saveAnthemOffline({
        id: a.id, title: a.title, category: a.category, region: a.region,
        tribe_or_kingdom: a.tribe_or_kingdom, cover_url: a.cover_url, audio_url: a.audio_url,
      });
      setOffline(offlineAnthemIds());
      bump(a.id, "downloads_count", a.downloads_count ?? 0, 1);
      (supabase as any).rpc("increment_anthem_stat", { _anthem_id: a.id, _stat: "download" }).then(() => {});
      toast.success("Saved for offline listening");
    } catch (e: any) {
      toast.error(e?.message || "Could not save for offline");
    } finally {
      setDownloading(null);
    }
  };

  const postComment = async () => {
    if (!newComment.trim() || !current) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Sign in to comment"); return; }
    const { data, error } = await (supabase as any).from("anthem_comments")
      .insert({ anthem_id: current.id, user_id: user.id, body: newComment.trim() })
      .select().single();
    if (error) { toast.error("Failed to post"); return; }
    setComments([data, ...comments]); setNewComment("");
  };

  /** Shared player markup — used by the desktop side panel and the mobile full view. */
  const renderPlayer = (variant: "desktop" | "mobile") => (
    <>
      {/* Cover fills the top of the panel */}
      <div className={cn(
        "relative w-full overflow-hidden bg-zinc-800 shadow-[0_20px_60px_-15px_rgba(251,191,36,0.25)] shrink-0",
        variant === "desktop" ? "rounded-t-2xl h-[38%]" : "aspect-square rounded-2xl"
      )}>
        {current?.cover_url
          ? <img src={current.cover_url} alt={current.title} className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center"><Music className="h-16 w-16 text-zinc-700" /></div>}
      </div>

      <div className={cn("flex flex-col gap-3 min-h-0 flex-1", variant === "desktop" ? "p-4" : "pt-4")}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold truncate">{current?.title ?? "Select an anthem"}</h3>
            <p className="text-sm text-zinc-400 truncate">
              {current ? `${current.category}${current.region ? " • " + current.region : ""}` : "Pick something to play"}
            </p>
          </div>
          <Waves active={playing} className="h-5 shrink-0" />
        </div>

        {/* progress — timer on the same line as the timeline */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] tabular-nums text-zinc-400 w-9 shrink-0">{fmtTime(progress)}</span>
          <input type="range" min={0} max={duration || 0} value={progress}
            onChange={(e) => { if (audioRef.current) audioRef.current.currentTime = Number(e.target.value); }}
            className="flex-1 accent-amber-500" />
          <span className="text-[11px] tabular-nums text-zinc-400 w-9 shrink-0 text-right">{fmtTime(duration)}</span>
        </div>

        <div className="flex items-center justify-between">
          <button onClick={() => setShuffle((s) => !s)} className={cn("p-2 rounded-full hover:bg-zinc-800 text-zinc-200", shuffle && "text-amber-400")}>
            <Shuffle className="h-4 w-4" />
          </button>
          <button onClick={onPrev} className="p-2 rounded-full hover:bg-zinc-800 text-zinc-200"><SkipBack className="h-5 w-5" /></button>
          <button onClick={() => current && setPlaying((p) => !p)}
            className="h-14 w-14 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center shadow-[0_10px_30px_-5px_rgba(251,191,36,0.6)]">
            {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-0.5 fill-black" />}
          </button>
          <button onClick={onNext} className="p-2 rounded-full hover:bg-zinc-800 text-zinc-200"><SkipForward className="h-5 w-5" /></button>
          <button onClick={() => setRepeat((r) => !r)} className={cn("p-2 rounded-full hover:bg-zinc-800 text-zinc-200", repeat && "text-amber-400")}>
            <Repeat className="h-4 w-4" />
          </button>

          {/* Single vertical volume control */}
          <div className="relative">
            <button onClick={() => setVolumeOpen((v) => !v)} className={cn("p-2 rounded-full hover:bg-zinc-800 text-zinc-200", volumeOpen && "text-amber-400")}>
              {volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {volumeOpen && (
              <div className="absolute bottom-11 right-0 z-40 rounded-xl border border-zinc-800 bg-zinc-950/95 p-3 shadow-xl">
                <input
                  type="range" min={0} max={1} step={0.01} value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="h-28 w-6 accent-amber-500"
                  style={{ writingMode: "vertical-lr" as any, direction: "rtl" }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        {current && (
          <div className="pt-2 border-t border-zinc-800">
            <AnthemActions
              a={current} stat={stat} liked={liked.has(current.id)} savedFlag={saved.has(current.id)}
              offline={offline.has(current.id)} downloading={downloading === current.id}
              onLike={handleLike} onSave={handleSave} onShare={handleShare} onDownload={handleDownload}
              size="md"
            />
          </div>
        )}

        {/* Tabs */}
        {current && (
          <Tabs defaultValue="lyrics" className="pt-1 min-h-0 flex-1 flex flex-col">
            <TabsList className="bg-zinc-900 border border-zinc-800 w-full grid grid-cols-4 overflow-hidden p-1 h-auto">
              {(["lyrics", "translation", "meaning", "comments"] as const).map((k) => (
                <TabsTrigger key={k} value={k}
                  className="text-[11px] px-1 capitalize data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400">
                  {k}
                </TabsTrigger>
              ))}
            </TabsList>
            {(["lyrics", "translation", "meaning"] as const).map((k) => (
              <TabsContent key={k} value={k} className="min-h-0 flex-1">
                <ScrollArea className={cn("mt-2 rounded-lg bg-zinc-900/50 p-3 border border-zinc-800", variant === "desktop" ? "h-full" : "h-56")}>
                  <p className="text-sm whitespace-pre-wrap text-zinc-300 leading-relaxed">
                    {(current as any)[k] || `No ${k} available.`}
                  </p>
                </ScrollArea>
              </TabsContent>
            ))}
            <TabsContent value="comments" className="min-h-0 flex-1">
              <div className={cn("mt-2 space-y-2 flex flex-col min-h-0", variant === "desktop" ? "h-full" : "h-64")}>
                <div className="flex gap-2">
                  <Input value={newComment} onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && postComment()}
                    placeholder="Add a comment..."
                    className="bg-zinc-900 border-zinc-800" />
                  <Button onClick={postComment} size="sm" className="bg-amber-500 text-black hover:bg-amber-600">Post</Button>
                </div>
                <ScrollArea className="flex-1 min-h-0 pr-2">
                  {comments.length === 0
                    ? <p className="text-xs text-zinc-500 text-center py-6">No comments yet</p>
                    : comments.map((c) => (
                      <div key={c.id} className="p-2 rounded-lg bg-zinc-900/50 border border-zinc-800 mb-2">
                        <p className="text-sm text-zinc-200">{c.body}</p>
                        <p className="text-[10px] text-zinc-500 mt-1">{new Date(c.created_at).toLocaleString()}</p>
                      </div>
                    ))}
                </ScrollArea>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100">
      <Seo title="School Anthems" description="Listen to school anthems and songs shared by schools on SOMA KONNECT." path="/anthems" />
      <style>{`
        @keyframes anthem-wave { 0%,100% { height: 25%; } 50% { height: 100%; } }
        .animate-anthem-wave { animation: anthem-wave 900ms ease-in-out infinite; height: 100%; }
      `}</style>

      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={(e) => setProgress((e.target as HTMLAudioElement).currentTime)}
        onLoadedMetadata={(e) => setDuration((e.target as HTMLAudioElement).duration)}
        onEnded={() => { repeat ? (audioRef.current!.currentTime = 0, audioRef.current!.play()) : onNext(); }}
      />

      <div className="xl:grid xl:grid-cols-[1fr_400px] xl:gap-4 xl:px-6">
        {/* LEFT COLUMN — header + lists */}
        <div className="min-w-0">
          <div className="sticky top-0 z-30 backdrop-blur-xl bg-[#0a0a0a]/85 border-b border-zinc-800/60 xl:border xl:rounded-b-2xl">
            <div className="px-3 md:px-6 xl:px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <button onClick={() => window.history.back()} className="lg:hidden p-2 rounded-full hover:bg-zinc-900">
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <Music className="h-6 w-6 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <h1 className="text-lg md:text-2xl font-bold truncate">Anthems</h1>
                    <p className="hidden md:block text-xs text-zinc-400">Celebrate our culture, our pride, our identity.</p>
                  </div>
                </div>
                <div className="relative hidden md:block flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                  <Input
                    value={search} onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search for anthems, tribes, kingdoms..."
                    className="pl-9 bg-zinc-900/70 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 rounded-full"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-2 text-zinc-200">
                  <NotificationBell />
                  <UserMenu />
                </div>
              </div>
            </div>

            {/* Mobile search */}
            <div className="md:hidden px-3 pb-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search anthems..." className="pl-9 bg-zinc-900/70 border-zinc-800 rounded-full" />
              </div>
            </div>

            {/* Category chips */}
            <div className="px-3 md:px-6 xl:px-4 pb-3 flex gap-2 overflow-x-auto scrollbar-hide">
              {ANTHEM_CATEGORIES.map((c) => (
                <button key={c.id} onClick={() => setCategory(c.id)}
                  className={cn("shrink-0 px-4 py-2 rounded-xl text-sm font-medium border transition-all",
                    category === c.id
                      ? "bg-amber-500 text-black border-amber-500 shadow-[0_4px_20px_-4px_rgba(251,191,36,0.5)]"
                      : "bg-zinc-900/60 border-zinc-800 text-zinc-300 hover:bg-zinc-800")}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6 px-3 md:px-6 xl:px-0 py-4 pb-32">
            {/* Trending */}
            {trending.length > 0 && !showDownloads && (
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base md:text-lg font-semibold flex items-center gap-2">
                    <span className="text-amber-400">📈</span> Trending Anthems
                  </h2>
                </div>
                <div className="flex gap-3 overflow-x-auto scrollbar-hide -mx-3 px-3 snap-x snap-mandatory">
                  {trending.map((a) => (
                    <div key={a.id}
                      className="group shrink-0 w-56 md:w-64 snap-start rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden hover:border-amber-500/40 transition-all">
                      <button onClick={() => playAnthem(a)} className="w-full text-left">
                        <div className="aspect-[4/3] relative bg-zinc-800">
                          {a.cover_url
                            ? <img src={a.cover_url} alt={a.title} className="w-full h-full object-cover" loading="lazy" />
                            : <div className="w-full h-full flex items-center justify-center"><Music className="h-10 w-10 text-zinc-700" /></div>}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="h-12 w-12 rounded-full bg-white/90 flex items-center justify-center">
                              {currentId === a.id && playing
                                ? <Pause className="h-5 w-5 text-black" />
                                : <Play className="h-5 w-5 text-black fill-black ml-0.5" />}
                            </div>
                          </div>
                          {currentId === a.id && playing && (
                            <div className="absolute bottom-2 left-2"><Waves active /></div>
                          )}
                        </div>
                        <div className="px-3 pt-3 text-left">
                          <div className="font-semibold text-sm truncate">{a.title}</div>
                          <div className="text-xs text-zinc-400 truncate">{a.tribe_or_kingdom || a.region || a.category}</div>
                        </div>
                      </button>
                      <div className="px-3 pb-3 pt-2">
                        <AnthemActions
                          a={a} stat={stat} liked={liked.has(a.id)} savedFlag={saved.has(a.id)}
                          offline={offline.has(a.id)} downloading={downloading === a.id}
                          onLike={handleLike} onSave={handleSave} onShare={handleShare} onDownload={handleDownload}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* All anthems / Downloads */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <button onClick={() => setShowDownloads(false)}
                  className={cn("text-base md:text-lg font-semibold px-1", showDownloads ? "text-zinc-500" : "text-zinc-100")}>
                  All Anthems
                </button>
                <button onClick={() => setShowDownloads(true)}
                  className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                    showDownloads
                      ? "bg-amber-500 text-black border-amber-500"
                      : "bg-zinc-900/60 border-zinc-800 text-zinc-300 hover:bg-zinc-800")}>
                  <Download className="h-3.5 w-3.5" /> Downloads ({offline.size})
                </button>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-amber-400" /></div>
              ) : listSource.length === 0 ? (
                <div className="text-center py-12 text-zinc-500 border border-dashed border-zinc-800 rounded-2xl">
                  <Music className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>{showDownloads ? "No offline anthems yet. Tap download on any anthem." : "No anthems yet in this category"}</p>
                  {!showDownloads && isAdmin && <Button onClick={() => setUploadOpen(true)} className="mt-4 bg-amber-500 text-black hover:bg-amber-600">Upload first anthem</Button>}
                </div>
              ) : (
                <AnthemsPaged
                  anthems={listSource}
                  currentId={currentId}
                  playing={playing}
                  liked={liked}
                  saved={saved}
                  offline={offline}
                  downloading={downloading}
                  stat={stat}
                  onPlay={playAnthem}
                  onLike={handleLike}
                  onSave={handleSave}
                  onShare={handleShare}
                  onDownload={handleDownload}
                  resetKey={JSON.stringify({ category, search, showDownloads })}
                />
              )}
            </section>
          </div>
        </div>

        {/* RIGHT PLAYER PANEL — starts at the very top, static, never scrolls */}
        <aside className="hidden xl:block">
          <div className="sticky top-2 h-[calc(100vh-1rem)] overflow-hidden rounded-2xl bg-gradient-to-b from-zinc-900/80 to-zinc-950 border border-zinc-800 flex flex-col">
            {renderPlayer("desktop")}
          </div>
        </aside>
      </div>

      {/* Mobile full-view player */}
      {current && mobilePlayerOpen && (
        <div className="fixed inset-0 z-50 xl:hidden bg-[#0a0a0a] overflow-y-auto">
          <div className="sticky top-0 z-10 flex items-center gap-2 px-3 py-2 bg-[#0a0a0a]/90 backdrop-blur-xl border-b border-zinc-800/60">
            <button onClick={() => setMobilePlayerOpen(false)} className="p-2 rounded-full hover:bg-zinc-900">
              <ChevronDown className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold truncate">Now playing</span>
          </div>
          <div className="px-4 pb-28 pt-3 flex flex-col">
            {renderPlayer("mobile")}
          </div>
        </div>
      )}

      {/* Mini player — hidden on xl where the big player is visible */}
      {current && !mobilePlayerOpen && (
        <div className="fixed bottom-16 lg:bottom-0 xl:hidden left-0 right-0 z-40 lg:left-[var(--sidebar-width,16rem)]">
          <div className="mx-2 lg:mx-0 mb-2 lg:mb-0 rounded-2xl lg:rounded-none border lg:border-x-0 border-amber-500/30 lg:border-t lg:border-b-0 bg-zinc-950/95 backdrop-blur-xl px-3 py-2 flex items-center gap-3 shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.6)]">
            <button onClick={() => setMobilePlayerOpen(true)} className="h-10 w-10 rounded-md overflow-hidden bg-zinc-800 shrink-0">
              {current.cover_url && <img src={current.cover_url} alt="" className="w-full h-full object-cover" />}
            </button>
            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setMobilePlayerOpen(true)}>
              <div className="flex items-center gap-2 min-w-0">
                <div className="text-sm font-semibold truncate">{current.title}</div>
                <Waves active={playing} className="h-3 shrink-0" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] tabular-nums text-zinc-400 shrink-0">{fmtTime(progress)}</span>
                <div className="h-1 flex-1 bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-500" style={{ width: `${duration ? (progress / duration) * 100 : 0}%` }} />
                </div>
                <span className="text-[10px] tabular-nums text-zinc-400 shrink-0">{fmtTime(duration)}</span>
              </div>
            </div>
            <button onClick={onPrev} className="p-1.5 hover:bg-zinc-800 rounded-full hidden sm:block"><SkipBack className="h-4 w-4" /></button>
            <button onClick={() => setPlaying((p) => !p)}
              className="h-10 w-10 rounded-full bg-amber-500 text-black flex items-center justify-center shrink-0">
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5 fill-black" />}
            </button>
            <button onClick={onNext} className="p-1.5 hover:bg-zinc-800 rounded-full hidden sm:block"><SkipForward className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      <Navigation />
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface ActionsProps {
  a: Anthem;
  stat: (a: Anthem, key: StatKey) => number;
  liked: boolean;
  savedFlag: boolean;
  offline: boolean;
  downloading: boolean;
  onLike: (a: Anthem) => void;
  onSave: (a: Anthem) => void;
  onShare: (a: Anthem) => void;
  onDownload: (a: Anthem) => void;
  size?: "sm" | "md";
}

function AnthemActions({
  a, stat, liked, savedFlag, offline, downloading, onLike, onSave, onShare, onDownload, size = "sm",
}: ActionsProps) {
  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  const btn = cn(
    "inline-flex items-center gap-1 rounded-full text-zinc-500 hover:text-zinc-200 transition-colors",
    size === "md" ? "text-xs px-2 py-1.5" : "text-[11px] px-1.5 py-1"
  );
  const icon = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  return (
    <div className="flex items-center justify-between gap-1" onClick={stop}>
      <span className={cn(btn, "cursor-default")} title="Plays">
        <Play className={icon} />{fmt(stat(a, "views"))}
      </span>
      <button className={btn} onClick={(e) => { stop(e); onLike(a); }} aria-label="Like">
        <Heart className={cn(icon, liked && "fill-red-400 text-red-400")} />{fmt(stat(a, "likes_count"))}
      </button>
      <button className={btn} onClick={(e) => { stop(e); onShare(a); }} aria-label="Share">
        <Share2 className={icon} />{fmt(stat(a, "shares_count"))}
      </button>
      <button className={btn} onClick={(e) => { stop(e); onDownload(a); }} aria-label="Download for offline">
        {downloading
          ? <Loader2 className={cn(icon, "animate-spin")} />
          : offline
            ? <Check className={cn(icon, "text-emerald-300")} />
            : <Download className={icon} />}
        {fmt(stat(a, "downloads_count"))}
      </button>
      <button className={btn} onClick={(e) => { stop(e); onSave(a); }} aria-label="Bookmark">
        <Bookmark className={cn(icon, savedFlag && "fill-amber-300 text-amber-300")} />{fmt(stat(a, "saves_count"))}
      </button>
    </div>
  );
}

interface AnthemsPagedProps {
  anthems: Anthem[];
  currentId: string | null;
  playing: boolean;
  liked: Set<string>;
  saved: Set<string>;
  offline: Set<string>;
  downloading: string | null;
  stat: (a: Anthem, key: StatKey) => number;
  onPlay: (a: Anthem) => void;
  onLike: (a: Anthem) => void;
  onSave: (a: Anthem) => void;
  onShare: (a: Anthem) => void;
  onDownload: (a: Anthem) => void;
  resetKey: string;
}

function AnthemsPaged({
  anthems, currentId, playing, liked, saved, offline, downloading, stat,
  onPlay, onLike, onSave, onShare, onDownload, resetKey,
}: AnthemsPagedProps) {
  const { page, setPage, totalPages, total, pageItems } = usePagination(anthems, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey,
  });
  return (
    <div className="space-y-2">
      {pageItems.map((a) => (
        <div key={a.id}
          className={cn("group flex items-center gap-3 p-2 md:p-3 rounded-xl border transition-all cursor-pointer",
            currentId === a.id
              ? "bg-amber-500/10 border-amber-500/30"
              : "bg-zinc-900/40 border-zinc-800 hover:bg-zinc-900 hover:border-zinc-700")}
          onClick={() => onPlay(a)}>
          <div className="relative h-14 w-14 md:h-16 md:w-16 shrink-0 rounded-lg overflow-hidden bg-zinc-800">
            {a.cover_url
              ? <img src={a.cover_url} alt={a.title} className="w-full h-full object-cover" loading="lazy" />
              : <div className="w-full h-full flex items-center justify-center"><Music className="h-6 w-6 text-zinc-600" /></div>}
            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              {currentId === a.id && playing
                ? <Pause className="h-6 w-6 text-white" />
                : <Play className="h-6 w-6 text-white fill-white" />}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="font-semibold text-sm md:text-base truncate">{a.title}</div>
              {currentId === a.id && playing && <Waves active className="h-3.5 shrink-0" />}
            </div>
            <div className="text-xs text-zinc-400 truncate">
              <span className="text-amber-400/90 capitalize">{a.category}</span>
              {a.region && <> • <span>{a.region}</span></>}
              {a.language && <span className="hidden md:inline"> • {a.language}</span>}
              {a.duration_seconds ? <span> • {fmtTime(a.duration_seconds)}</span> : null}
            </div>
            <div className="mt-1 max-w-xs">
              <AnthemActions
                a={a} stat={stat} liked={liked.has(a.id)} savedFlag={saved.has(a.id)}
                offline={offline.has(a.id)} downloading={downloading === a.id}
                onLike={onLike} onSave={onSave} onShare={onShare} onDownload={onDownload}
              />
            </div>
          </div>
        </div>
      ))}
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} totalItems={total} pageSize={PUBLIC_PAGE_SIZE} />
    </div>
  );
}
