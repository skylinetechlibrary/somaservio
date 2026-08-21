import Seo from "@/components/seo/Seo";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAnthems, useUserAnthemFlags, toggleAnthemLike, toggleAnthemSave, ANTHEM_CATEGORIES, type Anthem } from "@/hooks/useAnthems";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import {
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Heart, Bookmark, Share2, Download,
  Search, Music, Bell, ChevronRight, Volume2, Plus, MessageCircle, Loader2, ArrowLeft,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import Navigation from "@/components/Navigation";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";

const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}K` : `${n}`;
const fmtTime = (s: number) => {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

export default function AnthemsPage() {
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const { anthems, loading, reload } = useAnthems(category, search);
  const { isAdmin } = useUserRole();
  const [uploadOpen, setUploadOpen] = useState(false);

  const trending = useMemo(
    () => [...anthems].sort((a, b) => b.views - a.views).slice(0, 8),
    [anthems]
  );

  // Player state
  const [currentIdx, setCurrentIdx] = useState<number>(-1);
  const current = currentIdx >= 0 ? anthems[currentIdx] : null;
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Comments
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState("");

  const ids = useMemo(() => anthems.map(a => a.id), [anthems]);
  const { liked, saved, setLiked, setSaved } = useUserAnthemFlags(ids);

  // Load comments when current anthem changes & bump view
  useEffect(() => {
    if (!current) { setComments([]); return; }
    (async () => {
      const { data } = await (supabase as any)
        .from("anthem_comments").select("id,body,created_at,user_id").eq("anthem_id", current.id)
        .order("created_at", { ascending: false }).limit(50);
      setComments(data ?? []);
    })();
    (supabase as any).from("anthems").update({ views: (current.views ?? 0) + 1 }).eq("id", current.id).then(() => {});
  }, [current?.id]);

  // Audio control — only assign src when user actually presses play, to
  // avoid Supabase Storage egress for tracks the user never listens to.
  useEffect(() => {
    const a = audioRef.current; if (!a || !current) return;
    a.volume = volume;
    if (playing) {
      if (a.src !== current.audio_url) a.src = current.audio_url;
      a.play().catch(() => setPlaying(false));
    }
  }, [current?.id, playing]);

  useEffect(() => {
    const a = audioRef.current; if (!a) return;
    if (playing) a.play().catch(() => setPlaying(false)); else a.pause();
  }, [playing]);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);

  const onNext = () => {
    if (anthems.length === 0) return;
    const next = shuffle ? Math.floor(Math.random() * anthems.length) : (currentIdx + 1) % anthems.length;
    setCurrentIdx(next); setPlaying(true);
  };
  const onPrev = () => {
    if (anthems.length === 0) return;
    const prev = currentIdx <= 0 ? anthems.length - 1 : currentIdx - 1;
    setCurrentIdx(prev); setPlaying(true);
  };

  const playAt = (idx: number) => { setCurrentIdx(idx); setPlaying(true); };

  const handleLike = async (a: Anthem) => {
    const wasLiked = liked.has(a.id);
    const ok = await toggleAnthemLike(a.id, wasLiked);
    if (ok === false && !wasLiked) { toast.error("Sign in to like"); return; }
    const s = new Set(liked); wasLiked ? s.delete(a.id) : s.add(a.id); setLiked(s);
  };
  const handleSave = async (a: Anthem) => {
    const wasSaved = saved.has(a.id);
    const ok = await toggleAnthemSave(a.id, wasSaved);
    if (ok === false && !wasSaved) { toast.error("Sign in to save"); return; }
    const s = new Set(saved); wasSaved ? s.delete(a.id) : s.add(a.id); setSaved(s);
    toast.success(wasSaved ? "Removed from saved" : "Saved");
  };
  const handleShare = async (a: Anthem) => {
    const url = `${window.location.origin}/anthems?id=${a.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: a.title, url }); } catch {}
    } else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
  };
  const handleDownload = (a: Anthem) => {
    const link = document.createElement("a"); link.href = a.audio_url; link.download = `${a.title}.mp3`;
    document.body.appendChild(link); link.click(); link.remove();
    (supabase as any).from("anthems").update({ downloads_count: (a.downloads_count ?? 0) + 1 }).eq("id", a.id).then(() => {});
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

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 -m-0 lg:-mt-0">
      <Seo title="School Anthems" description="Listen to school anthems and songs shared by schools on SOMA KONNECT." path="/anthems" />
      {/* Scoped dark wrapper. Sidebar/Topbar from AppShell remain untouched */}
      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={e => setProgress((e.target as HTMLAudioElement).currentTime)}
        onLoadedMetadata={e => setDuration((e.target as HTMLAudioElement).duration)}
        onEnded={() => { repeat ? (audioRef.current!.currentTime = 0, audioRef.current!.play()) : onNext(); }}
      />

      {/* Header */}
      <div className="sticky top-0 z-30 backdrop-blur-xl bg-[#0a0a0a]/85 border-b border-zinc-800/60">
        <div className="px-3 md:px-6 py-3 flex items-center gap-3">
          <button onClick={() => window.history.back()} className="lg:hidden p-2 rounded-full hover:bg-zinc-900">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Music className="h-6 w-6 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg md:text-2xl font-bold truncate">Anthems</h1>
              <p className="hidden md:block text-xs text-zinc-400">Celebrate our culture, our pride, our identity.</p>
            </div>
          </div>
          <div className="relative hidden md:block flex-1 max-w-xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <Input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search for anthems, tribes, kingdoms..."
              className="pl-9 bg-zinc-900/70 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 rounded-full"
            />
          </div>
          <Button variant="ghost" size="icon" className="text-zinc-300 hover:bg-zinc-900 rounded-full"><Bell className="h-5 w-5" /></Button>
        </div>
        {/* Mobile search */}
        <div className="md:hidden px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <Input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search anthems..." className="pl-9 bg-zinc-900/70 border-zinc-800 rounded-full" />
          </div>
        </div>
        {/* Category chips */}
        <div className="px-3 md:px-6 pb-3 flex gap-2 overflow-x-auto scrollbar-hide">
          {ANTHEM_CATEGORIES.map(c => (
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

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-4 px-3 md:px-6 py-4 pb-32">
        {/* MAIN */}
        <div className="space-y-6 min-w-0">
          {/* Trending */}
          {trending.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base md:text-lg font-semibold flex items-center gap-2">
                  <span className="text-amber-400">📈</span> Trending Anthems
                </h2>
                <button className="text-amber-400 text-sm hover:underline">View all</button>
              </div>
              <div className="flex gap-3 overflow-x-auto scrollbar-hide -mx-3 px-3 snap-x snap-mandatory">
                {trending.map((a, i) => (
                  <button key={a.id} onClick={() => playAt(anthems.findIndex(x => x.id === a.id))}
                    className="group shrink-0 w-56 md:w-64 snap-start rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden hover:border-amber-500/40 transition-all hover:-translate-y-1">
                    <div className="aspect-[4/3] relative bg-zinc-800">
                      {a.cover_url
                        ? <img src={a.cover_url} alt={a.title} className="w-full h-full object-cover" loading="lazy" />
                        : <div className="w-full h-full flex items-center justify-center"><Music className="h-10 w-10 text-zinc-700" /></div>}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="h-12 w-12 rounded-full bg-white/90 flex items-center justify-center">
                          <Play className="h-5 w-5 text-black fill-black ml-0.5" />
                        </div>
                      </div>
                    </div>
                    <div className="p-3 text-left">
                      <div className="font-semibold text-sm truncate">{a.title}</div>
                      <div className="text-xs text-zinc-400 truncate">{a.tribe_or_kingdom || a.region || a.category}</div>
                      <div className="flex items-center gap-3 mt-2 text-xs text-zinc-400">
                        <span className="flex items-center gap-1"><Play className="h-3 w-3" />{fmt(a.views)}</span>
                        <span className="flex items-center gap-1"><Heart className="h-3 w-3" />{fmt(a.likes_count)}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* All anthems */}
          <section>
            <h2 className="text-base md:text-lg font-semibold mb-3">All Anthems</h2>
            {loading ? (
              <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-amber-400" /></div>
            ) : anthems.length === 0 ? (
              <div className="text-center py-12 text-zinc-500 border border-dashed border-zinc-800 rounded-2xl">
                <Music className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p>No anthems yet in this category</p>
                {isAdmin && <Button onClick={() => setUploadOpen(true)} className="mt-4 bg-amber-500 text-black hover:bg-amber-600">Upload first anthem</Button>}
              </div>
            ) : (
              <AnthemsPaged
                anthems={anthems}
                current={current}
                playing={playing}
                saved={saved}
                onPlay={playAt}
                onSave={handleSave}
                resetKey={JSON.stringify({ category, search })}
              />
            )}
          </section>
        </div>

        {/* RIGHT PLAYER PANEL */}
        <aside className="hidden xl:block">
          <div className="sticky top-[180px] rounded-2xl bg-gradient-to-b from-zinc-900/80 to-zinc-950 border border-zinc-800 p-5 space-y-4">
            <div className="aspect-square rounded-xl overflow-hidden bg-zinc-800 shadow-[0_20px_60px_-15px_rgba(251,191,36,0.25)]">
              {current?.cover_url
                ? <img src={current.cover_url} alt={current.title} className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center"><Music className="h-16 w-16 text-zinc-700" /></div>}
            </div>
            <div>
              <h3 className="text-xl font-bold truncate">{current?.title ?? "Select an anthem"}</h3>
              <p className="text-sm text-zinc-400 truncate">
                {current ? `${current.category}${current.region ? " • " + current.region : ""}` : "Pick something to play"}
              </p>
            </div>

            {/* progress */}
            <div>
              <input type="range" min={0} max={duration || 0} value={progress}
                onChange={e => { if (audioRef.current) audioRef.current.currentTime = Number(e.target.value); }}
                className="w-full accent-amber-500" />
              <div className="flex justify-between text-[11px] text-zinc-500 mt-1">
                <span>{fmtTime(progress)}</span><span>{fmtTime(duration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button onClick={() => setShuffle(s => !s)} className={cn("p-2 rounded-full hover:bg-zinc-800", shuffle && "text-amber-400")}>
                <Shuffle className="h-4 w-4" />
              </button>
              <button onClick={onPrev} className="p-2 rounded-full hover:bg-zinc-800"><SkipBack className="h-5 w-5" /></button>
              <button onClick={() => current && setPlaying(p => !p)}
                className="h-14 w-14 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center shadow-[0_10px_30px_-5px_rgba(251,191,36,0.6)]">
                {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-0.5 fill-black" />}
              </button>
              <button onClick={onNext} className="p-2 rounded-full hover:bg-zinc-800"><SkipForward className="h-5 w-5" /></button>
              <button onClick={() => setRepeat(r => !r)} className={cn("p-2 rounded-full hover:bg-zinc-800", repeat && "text-amber-400")}>
                <Repeat className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-zinc-400" />
              <input type="range" min={0} max={1} step={0.01} value={volume} onChange={e => setVolume(Number(e.target.value))}
                className="flex-1 accent-amber-500" />
            </div>

            {/* Actions */}
            {current && (
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-zinc-800">
                <button onClick={() => handleSave(current)} className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-zinc-900 text-xs text-zinc-300">
                  <Bookmark className={cn("h-4 w-4", saved.has(current.id) && "fill-amber-400 text-amber-400")} />Save
                </button>
                <button onClick={() => handleLike(current)} className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-zinc-900 text-xs text-zinc-300">
                  <Heart className={cn("h-4 w-4", liked.has(current.id) && "fill-red-500 text-red-500")} />Like
                </button>
                <button onClick={() => handleShare(current)} className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-zinc-900 text-xs text-zinc-300">
                  <Share2 className="h-4 w-4" />Share
                </button>
                <button onClick={() => handleDownload(current)} className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-zinc-900 text-xs text-zinc-300">
                  <Download className="h-4 w-4" />Download
                </button>
              </div>
            )}

            {/* Tabs */}
            {current && (
              <Tabs defaultValue="lyrics" className="pt-2">
                <TabsList className="bg-zinc-900 border border-zinc-800 w-full justify-start overflow-x-auto">
                  <TabsTrigger value="lyrics" className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400">Lyrics</TabsTrigger>
                  <TabsTrigger value="translation" className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400">Translation</TabsTrigger>
                  <TabsTrigger value="meaning" className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400">Meaning</TabsTrigger>
                  <TabsTrigger value="comments" className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400">Comments</TabsTrigger>
                </TabsList>
                {(["lyrics", "translation", "meaning"] as const).map(k => (
                  <TabsContent key={k} value={k}>
                    <ScrollArea className="h-56 mt-2 rounded-lg bg-zinc-900/50 p-3 border border-zinc-800">
                      <p className="text-sm whitespace-pre-wrap text-zinc-300 leading-relaxed">
                        {(current as any)[k] || `No ${k} available.`}
                      </p>
                    </ScrollArea>
                  </TabsContent>
                ))}
                <TabsContent value="comments">
                  <div className="mt-2 space-y-2">
                    <div className="flex gap-2">
                      <Input value={newComment} onChange={e => setNewComment(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && postComment()}
                        placeholder="Add a comment..."
                        className="bg-zinc-900 border-zinc-800" />
                      <Button onClick={postComment} size="sm" className="bg-amber-500 text-black hover:bg-amber-600">Post</Button>
                    </div>
                    <ScrollArea className="h-44 pr-2">
                      {comments.length === 0
                        ? <p className="text-xs text-zinc-500 text-center py-6">No comments yet</p>
                        : comments.map(c => (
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
        </aside>
      </div>

      {/* Mini player bottom */}
      {current && (
        <div className="fixed bottom-16 lg:bottom-0 left-0 right-0 z-40 lg:left-[var(--sidebar-width,16rem)]">
          <div className="mx-2 lg:mx-0 mb-2 lg:mb-0 rounded-2xl lg:rounded-none border lg:border-x-0 border-amber-500/30 lg:border-t lg:border-b-0 bg-zinc-950/95 backdrop-blur-xl px-3 py-2 flex items-center gap-3 shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.6)]">
            <div className="h-10 w-10 rounded-md overflow-hidden bg-zinc-800 shrink-0">
              {current.cover_url && <img src={current.cover_url} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold truncate">{current.title}</div>
              <div className="text-[11px] text-zinc-400 truncate">{current.tribe_or_kingdom || current.region || current.category}</div>
              <div className="h-1 bg-zinc-800 rounded-full mt-1 overflow-hidden">
                <div className="h-full bg-amber-500" style={{ width: `${duration ? (progress / duration) * 100 : 0}%` }} />
              </div>
            </div>
            <button onClick={onPrev} className="p-1.5 hover:bg-zinc-800 rounded-full hidden sm:block"><SkipBack className="h-4 w-4" /></button>
            <button onClick={() => setPlaying(p => !p)}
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

interface AnthemsPagedProps {
  anthems: Anthem[];
  current: Anthem | null;
  playing: boolean;
  saved: Set<string>;
  onPlay: (index: number) => void;
  onSave: (a: Anthem) => void;
  resetKey: string;
}

function AnthemsPaged({ anthems, current, playing, saved, onPlay, onSave, resetKey }: AnthemsPagedProps) {
  const { page, setPage, totalPages, total, from, pageItems } = usePagination(anthems, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey,
  });
  return (
    <div className="space-y-2">
      {pageItems.map((a, idx) => {
        const i = from + idx;
        return (
          <div key={a.id}
            className={cn("group flex items-center gap-3 p-2 md:p-3 rounded-xl border transition-all cursor-pointer",
              current?.id === a.id
                ? "bg-amber-500/10 border-amber-500/30"
                : "bg-zinc-900/40 border-zinc-800 hover:bg-zinc-900 hover:border-zinc-700")}
            onClick={() => onPlay(i)}>
            <div className="relative h-14 w-14 md:h-16 md:w-16 shrink-0 rounded-lg overflow-hidden bg-zinc-800">
              {a.cover_url
                ? <img src={a.cover_url} alt={a.title} className="w-full h-full object-cover" loading="lazy" />
                : <div className="w-full h-full flex items-center justify-center"><Music className="h-6 w-6 text-zinc-600" /></div>}
              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                {current?.id === a.id && playing
                  ? <Pause className="h-6 w-6 text-white" />
                  : <Play className="h-6 w-6 text-white fill-white" />}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm md:text-base truncate">{a.title}</div>
              <div className="text-xs text-zinc-400 truncate">
                <span className="text-amber-400/90 capitalize">{a.category}</span>
                {a.region && <> • <span>{a.region}</span></>}
                {a.language && <span className="hidden md:inline"> • {a.language}</span>}
              </div>
              <div className="flex items-center gap-3 mt-1 text-[11px] text-zinc-500">
                <span className="flex items-center gap-1"><Play className="h-3 w-3" />{fmt(a.views)}</span>
                <span className="flex items-center gap-1"><Heart className="h-3 w-3" />{fmt(a.likes_count)}</span>
                {a.duration_seconds ? <span>{fmtTime(a.duration_seconds)}</span> : null}
              </div>
            </div>
            <button onClick={(e) => { e.stopPropagation(); onSave(a); }}
              className="p-2 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-amber-400">
              <Bookmark className={cn("h-4 w-4", saved.has(a.id) && "fill-amber-400 text-amber-400")} />
            </button>
          </div>
        );
      })}
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} totalItems={total} pageSize={PUBLIC_PAGE_SIZE} />
    </div>
  );
}
