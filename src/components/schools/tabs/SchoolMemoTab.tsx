import { useNavigationState } from '@/hooks/useNavigationState';
import { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Camera, Video, Search, ArrowUpDown, LayoutGrid, List, ImageIcon,
  Play, Calendar, X, ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { MemoMediaActions, type MemoStats } from '../MemoMediaActions';
import type { SchoolMedia } from '../types';




interface SchoolMemoTabProps {
  media: SchoolMedia[];
}

export const MEMO_CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Media' },
  { id: 'school_events', label: 'School Events' },
  { id: 'class_activities', label: 'Class Activities' },
  { id: 'trips_excursions', label: 'Trips & Excursions' },
  { id: 'graduation', label: 'Graduation' },
  { id: 'sports', label: 'Sports' },
  { id: 'performances', label: 'Performances' },
  { id: 'cultural_day', label: 'Cultural Day' },
  { id: 'others', label: 'Others' },
];

type MediaTypeFilter = 'all' | 'photo' | 'video';
type SortMode = 'newest' | 'oldest' | 'title';
type ViewMode = 'grid' | 'list';

const SchoolMemoTab = ({ media }: SchoolMemoTabProps) => {
  const [selectedCategory, setSelectedCategory] = useNavigationState<string>("components/schools/tabs/SchoolMemoTab.tsx.selectedCategory", 'all');
  const [mediaType, setMediaType] = useNavigationState<MediaTypeFilter>("components/schools/tabs/SchoolMemoTab.tsx.mediaType", 'all');
  const [mediaTypeSelect, setMediaTypeSelect] = useNavigationState<'all' | 'photo' | 'video'>("components/schools/tabs/SchoolMemoTab.tsx.mediaTypeSelect", 'all');
  const [sortMode, setSortMode] = useNavigationState<SortMode>("components/schools/tabs/SchoolMemoTab.tsx.sortMode", 'newest');
  const [viewMode, setViewMode] = useNavigationState<ViewMode>("components/schools/tabs/SchoolMemoTab.tsx.viewMode", 'grid');
  const [search, setSearch] = useNavigationState("components/schools/tabs/SchoolMemoTab.tsx.search", '');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, MemoStats>>({});

  // Seed stats from media rows
  useEffect(() => {
    setStats((prev) => {
      const next: Record<string, MemoStats> = { ...prev };
      for (const m of media) {
        next[m.id] = {
          likes: m.likes_count ?? 0,
          shares: m.share_count ?? 0,
          downloads: m.download_count ?? 0,
          liked: prev[m.id]?.liked ?? false,
        };
      }
      return next;
    });
  }, [media]);

  // Current user + their likes
  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id ?? null;
      if (!active) return;
      setUserId(uid);
      if (!uid || media.length === 0) return;
      const { data: likes } = await supabase
        .from('school_media_likes')
        .select('media_id')
        .eq('user_id', uid)
        .in('media_id', media.map((m) => m.id));
      if (!active || !likes) return;
      const likedIds = new Set(likes.map((l: any) => l.media_id));
      setStats((prev) => {
        const next = { ...prev };
        for (const id of likedIds) {
          next[id as string] = { ...(next[id as string] ?? { likes: 0, shares: 0, downloads: 0, liked: false }), liked: true };
        }
        return next;
      });
    })();
    return () => { active = false; };
  }, [media]);

  const patchStats = useCallback((mediaId: string, next: Partial<MemoStats>) => {
    setStats((prev) => ({
      ...prev,
      [mediaId]: { ...(prev[mediaId] ?? { likes: 0, shares: 0, downloads: 0, liked: false }), ...next },
    }));
  }, []);

  const statsFor = (id: string): MemoStats => stats[id] ?? { likes: 0, shares: 0, downloads: 0, liked: false };


  // Category counts
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: media.length };
    for (const cat of MEMO_CATEGORIES) if (cat.id !== 'all') map[cat.id] = 0;
    for (const m of media) {
      const key = (m.category || 'others').toLowerCase();
      map[key] = (map[key] ?? 0) + 1;
    }
    return map;
  }, [media]);

  const filtered = useMemo(() => {
    let list = media.slice();
    if (selectedCategory !== 'all') list = list.filter((m) => (m.category || 'others') === selectedCategory);
    if (mediaType === 'photo' || mediaTypeSelect === 'photo') list = list.filter((m) => m.media_type === 'photo');
    else if (mediaType === 'video' || mediaTypeSelect === 'video') list = list.filter((m) => m.media_type === 'video');
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((m) =>
        [m.title, m.description, m.event_name, ...(m.tags || [])]
          .filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
      );
    }
    list.sort((a, b) => {
      if (sortMode === 'title') return (a.title || '').localeCompare(b.title || '');
      const ad = new Date(a.event_date || a.created_at).getTime();
      const bd = new Date(b.event_date || b.created_at).getTime();
      return sortMode === 'oldest' ? ad - bd : bd - ad;
    });
    return list;
  }, [media, selectedCategory, mediaType, mediaTypeSelect, search, sortMode]);

  const activeCat = MEMO_CATEGORIES.find((c) => c.id === selectedCategory);

  const selected = selectedIndex !== null ? filtered[selectedIndex] ?? null : null;

  const closeViewer = useCallback(() => setSelectedIndex(null), []);
  const goPrev = useCallback(() => {
    setSelectedIndex((i) => (i === null || filtered.length === 0 ? i : (i - 1 + filtered.length) % filtered.length));
  }, [filtered.length]);
  const goNext = useCallback(() => {
    setSelectedIndex((i) => (i === null || filtered.length === 0 ? i : (i + 1) % filtered.length));
  }, [filtered.length]);

  // Keyboard navigation
  useEffect(() => {
    if (selectedIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIndex, goPrev, goNext]);

  // Preload only adjacent media
  useEffect(() => {
    if (selectedIndex === null || filtered.length === 0) return;
    const neighbours = [
      filtered[(selectedIndex - 1 + filtered.length) % filtered.length],
      filtered[(selectedIndex + 1) % filtered.length],
    ];
    neighbours.forEach((n) => {
      if (!n) return;
      const src = n.media_type === 'photo' ? n.url : n.cover_url;
      if (src) { const img = new Image(); img.src = src; }
    });
  }, [selectedIndex, filtered]);

  // Swipe support
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touchStart.current;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    touchStart.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext(); else goPrev();
    }
  };





  return (
    <div className="container mx-auto px-3 md:px-6 py-4 md:py-6 space-y-4">



      {/* Main content */}
      <div className={`grid grid-cols-1 gap-4 items-start ${sidebarHidden ? 'md:grid-cols-1' : 'md:grid-cols-[280px_1fr]'}`}>
        {/* Left: Categories (PC only) — sticky */}
        <Card className={`${sidebarHidden ? 'hidden' : 'hidden md:block'} border border-border/60 sticky top-[112px] max-h-[calc(100vh-8rem)] overflow-y-auto`}>

          <div className="p-4 border-b border-border/60 flex items-center justify-between">
            <h3 className="font-semibold text-sm">Memo Categories</h3>
            <Button
              variant="ghost" size="icon" className="h-7 w-7"
              onClick={() => setSidebarHidden(true)}
              aria-label="Hide categories"
            >
              <PanelLeftClose className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
          <div className="p-2">
            {MEMO_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              const count = categoryCounts[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-primary/10 text-primary font-medium'
                      : 'hover:bg-muted text-foreground'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span className={`text-xs ${active ? 'text-primary' : 'text-muted-foreground'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right: Toolbar + Grid */}
        <div className="space-y-3 md:space-y-4">
          {/* Mobile toolbar (two rows) */}
          <div className="md:hidden space-y-2">
            {/* Row 1: Categories dropdown + Photos + Videos + view toggle */}
            <div className="flex items-center gap-2">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="h-10 flex-1 min-w-0">
                  <SelectValue placeholder="All Media" />
                </SelectTrigger>
                <SelectContent>
                  {MEMO_CATEGORIES.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label} ({categoryCounts[c.id] ?? 0})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant={mediaTypeSelect === 'photo' ? 'secondary' : 'outline'}
                className="h-10 px-3"
                onClick={() => setMediaTypeSelect(mediaTypeSelect === 'photo' ? 'all' : 'photo')}
              >
                Photos
              </Button>
              <Button
                type="button"
                variant={mediaTypeSelect === 'video' ? 'secondary' : 'outline'}
                className="h-10 px-3"
                onClick={() => setMediaTypeSelect(mediaTypeSelect === 'video' ? 'all' : 'video')}
              >
                Videos
              </Button>
              <div className="flex items-center rounded-md border border-border overflow-hidden shrink-0">
                <Button
                  variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                  size="icon" className="h-10 w-10 rounded-none"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                  size="icon" className="h-10 w-10 rounded-none"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
            {/* Row 2: Search + Sort */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search memories..."
                  className="pl-9 h-10"
                />
              </div>
              <Select value={sortMode} onValueChange={(v) => setSortMode(v as SortMode)}>
                <SelectTrigger className="h-10 w-40">
                  <div className="flex items-center gap-2">
                    <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="title">Title (A–Z)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Desktop/tablet toolbar (unchanged) */}
          <div className="hidden md:flex md:flex-row md:items-center gap-3">
            <Button
              variant="outline" size="icon" className="h-10 w-10 shrink-0"
              onClick={() => setSidebarHidden((v) => !v)}
              aria-label={sidebarHidden ? 'Show categories' : 'Hide categories'}
            >
              {sidebarHidden ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </Button>
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search memories..."
                className="pl-9 h-10"
              />
            </div>

            <Button
              type="button"
              variant={mediaTypeSelect === 'photo' ? 'secondary' : 'outline'}
              className="h-10 w-40"
              onClick={() => setMediaTypeSelect(mediaTypeSelect === 'photo' ? 'all' : 'photo')}
            >
              All Photos
            </Button>

            <Button
              type="button"
              variant={mediaTypeSelect === 'video' ? 'secondary' : 'outline'}
              className="h-10 w-40"
              onClick={() => setMediaTypeSelect(mediaTypeSelect === 'video' ? 'all' : 'video')}
            >
              All Videos
            </Button>



            <div className="flex items-center gap-2">
              <Select value={sortMode} onValueChange={(v) => setSortMode(v as SortMode)}>
                <SelectTrigger className="h-10 w-44">
                  <div className="flex items-center gap-2">
                    <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="title">Title (A–Z)</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex items-center rounded-md border border-border overflow-hidden">
                <Button
                  variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                  size="icon" className="h-10 w-10 rounded-none"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                  size="icon" className="h-10 w-10 rounded-none"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"

                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Active category chip */}
          {activeCat && activeCat.id !== 'all' && (
            <div className="text-sm text-muted-foreground">
              Showing <span className="font-medium text-foreground">{activeCat.label}</span> · {filtered.length} item{filtered.length === 1 ? '' : 's'}
            </div>
          )}

          {/* Content */}
          {filtered.length === 0 ? (
            <Card className="border border-border/60">
              <CardContent className="py-16 flex flex-col items-center text-center">
                <div className="relative mb-4">
                  <ImageIcon className="h-16 w-16 text-primary/40" />
                  <Play className="h-6 w-6 text-primary absolute -right-2 -bottom-1 bg-background rounded-full p-1" />
                </div>
                <h3 className="font-semibold text-lg">No Memories Yet</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                  Your photo and video memories will appear here.<br />
                  Capture moments and they'll be displayed in your memo.
                </p>
              </CardContent>
            </Card>
          ) : viewMode === 'grid' ? (
            <div
              className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${
                sidebarHidden ? 'lg:grid-cols-5 xl:grid-cols-6' : 'lg:grid-cols-4'
              }`}
            >
              {filtered.map((item, idx) => (
                <MediaTile
                  key={item.id}
                  item={item}
                  onOpen={() => setSelectedIndex(idx)}
                  stats={statsFor(item.id)}
                  userId={userId}
                  onStats={patchStats}
                />
              ))}
            </div>
          ) : (
            <div className={`grid grid-cols-1 gap-2 ${sidebarHidden ? 'lg:grid-cols-2' : ''}`}>
              {filtered.map((item, idx) => (
                <MediaRow
                  key={item.id}
                  item={item}
                  onOpen={() => setSelectedIndex(idx)}
                  stats={statsFor(item.id)}
                  userId={userId}
                  onStats={patchStats}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen viewer */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && closeViewer()}>
        <DialogContent
          className="max-w-4xl p-0 overflow-hidden [&>button]:hidden"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {selected && (
            <div className="relative">
              <button
                onClick={closeViewer}
                aria-label="Close"
                className="absolute right-3 top-3 z-50 h-10 w-10 rounded-full bg-black/70 hover:bg-black/85 text-white flex items-center justify-center shadow-lg transition-colors"
              >
                <X className="h-5 w-5 text-white" />
              </button>

              {filtered.length > 1 && (
                <>
                  <button
                    onClick={goPrev}
                    aria-label="Previous media"
                    className="absolute left-2 md:left-3 top-1/2 -translate-y-1/2 z-50 h-12 w-12 md:h-14 md:w-14 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center shadow-lg transition-all hover:scale-110"
                  >
                    <ChevronLeft className="h-7 w-7 text-white" />
                  </button>
                  <button
                    onClick={goNext}
                    aria-label="Next media"
                    className="absolute right-2 md:right-3 top-1/2 -translate-y-1/2 z-50 h-12 w-12 md:h-14 md:w-14 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center shadow-lg transition-all hover:scale-110"
                  >
                    <ChevronRight className="h-7 w-7 text-white" />
                  </button>
                </>
              )}

              {selected.media_type === 'photo' ? (
                <img
                  key={selected.id}
                  src={selected.url}
                  alt={selected.title || 'School photo'}
                  className="w-full max-h-[75vh] object-contain bg-black animate-fade-in"
                />
              ) : (
                <video
                  key={selected.id}
                  src={selected.url}
                  poster={selected.cover_url || undefined}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[75vh] bg-black"
                />
              )}
              {(selected.title || selected.description || selected.event_name) && (
                <div className="p-4 space-y-1">
                  {selected.title && <h4 className="font-semibold">{selected.title}</h4>}
                  {(selected.event_name || selected.event_date) && (
                    <p className="text-xs text-muted-foreground flex items-center gap-2">
                      {selected.event_name && <span>{selected.event_name}</span>}
                      {selected.event_date && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(selected.event_date), 'MMM d, yyyy')}
                        </span>
                      )}
                    </p>
                  )}
                  {selected.description && <p className="text-sm text-muted-foreground">{selected.description}</p>}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
};

interface TileProps {
  item: SchoolMedia;
  onOpen: () => void;
  stats: MemoStats;
  userId: string | null;
  onStats: (mediaId: string, next: Partial<MemoStats>) => void;
}

const MediaTile = ({ item, onOpen, stats, userId, onStats }: TileProps) => {
  const isVideo = item.media_type === 'video';
  const cover = item.cover_url || (isVideo ? undefined : item.url);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}
      className="group relative aspect-square rounded-lg overflow-hidden bg-muted border border-border/60 text-left cursor-pointer"
    >
      {cover ? (
        <img src={cover} alt={item.title || 'Memo'} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform" loading="lazy" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
          <Video className="h-8 w-8" />
        </div>
      )}
      {isVideo && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="h-10 w-10 rounded-full bg-black/60 text-white flex items-center justify-center">
            <Play className="h-5 w-5 ml-0.5" />
          </div>
        </div>
      )}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 space-y-1">
        {item.title && <p className="text-white text-xs font-medium truncate">{item.title}</p>}
        <MemoMediaActions item={item} stats={stats} userId={userId} onStats={onStats} variant="overlay" />
      </div>
    </div>
  );
};

const MediaRow = ({ item, onOpen, stats, userId, onStats }: TileProps) => {
  const isVideo = item.media_type === 'video';
  const cover = item.cover_url || (isVideo ? undefined : item.url);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}
      className="w-full flex items-center gap-3 p-2 rounded-lg border border-border/60 bg-card hover:bg-muted/50 text-left cursor-pointer"
    >
      <div className="h-16 w-16 rounded-md overflow-hidden bg-muted shrink-0 relative">
        {cover ? (
          <img src={cover} alt={item.title || 'Memo'} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            <Video className="h-5 w-5" />
          </div>
        )}
        {isVideo && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Play className="h-4 w-4 text-white drop-shadow" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <p className="text-sm font-medium truncate">{item.title || 'Untitled'}</p>
        <p className="text-xs text-muted-foreground truncate">
          {item.event_name || (item.category ?? '').replace(/_/g, ' ')}
        </p>
        <MemoMediaActions item={item} stats={stats} userId={userId} onStats={onStats} />
      </div>
      {item.event_date && (
        <span className="text-xs text-muted-foreground shrink-0 hidden sm:inline-flex items-center gap-1">
          <Calendar className="h-3 w-3" /> {format(new Date(item.event_date), 'MMM d')}
        </span>
      )}
    </div>
  );
};

export default SchoolMemoTab;
