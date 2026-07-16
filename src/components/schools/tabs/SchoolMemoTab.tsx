import { useMemo, useState } from 'react';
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
  Play, Calendar, MapPin,
} from 'lucide-react';
import { format } from 'date-fns';
import { useIsMobile } from '@/hooks/use-mobile';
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

type MediaTypeFilter = 'all' | 'photo' | 'video' | 'albums';
type SortMode = 'newest' | 'oldest' | 'title';
type ViewMode = 'grid' | 'list';

const SchoolMemoTab = ({ media }: SchoolMemoTabProps) => {
  const isMobile = useIsMobile();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [mediaType, setMediaType] = useState<MediaTypeFilter>('all');
  const [mediaTypeSelect, setMediaTypeSelect] = useState<'all' | 'photo' | 'video'>('all');
  const [selectedAlbum, setSelectedAlbum] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<SchoolMedia | null>(null);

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

  const albums = useMemo(() => {
    const set = new Set<string>();
    media.forEach((m) => m.album && set.add(m.album));
    return Array.from(set).sort();
  }, [media]);

  const filtered = useMemo(() => {
    let list = media.slice();
    if (selectedCategory !== 'all') list = list.filter((m) => (m.category || 'others') === selectedCategory);
    if (mediaType === 'photo' || mediaTypeSelect === 'photo') list = list.filter((m) => m.media_type === 'photo');
    else if (mediaType === 'video' || mediaTypeSelect === 'video') list = list.filter((m) => m.media_type === 'video');
    else if (mediaType === 'albums') list = list.filter((m) => !!m.album);
    if (selectedAlbum !== 'all') list = list.filter((m) => m.album === selectedAlbum);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((m) =>
        [m.title, m.description, m.event_name, m.album, ...(m.tags || [])]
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
  }, [media, selectedCategory, mediaType, mediaTypeSelect, selectedAlbum, search, sortMode]);

  const activeCat = MEMO_CATEGORIES.find((c) => c.id === selectedCategory);

  return (
    <div className="container mx-auto px-3 md:px-6 py-4 md:py-6 space-y-4">
      {/* Header card — desktop/tablet only */}
      <Card className="hidden md:block border border-border/60 shadow-sm">
        <CardContent className="p-4 md:p-6 space-y-4">
          <div className="flex items-start gap-3 md:gap-4">
            <div className="h-12 w-12 md:h-14 md:w-14 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Camera className="h-6 w-6 md:h-7 md:w-7" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm md:text-base text-muted-foreground mt-1">Your photo and video memories</p>
            </div>
          </div>

          {/* Media type tabs */}
          <Tabs value={mediaType} onValueChange={(v) => setMediaType(v as MediaTypeFilter)}>
            <TabsList className="grid grid-cols-4 w-full md:max-w-xl bg-muted/40 h-11">
              <TabsTrigger value="all">All Media</TabsTrigger>
              <TabsTrigger value="photo">Photos</TabsTrigger>
              <TabsTrigger value="video">Videos</TabsTrigger>
              <TabsTrigger value="albums">Albums</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardContent>
      </Card>


      {/* Main content */}
      <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-4">
        {/* Left: Categories (PC only) */}
        <Card className="hidden md:block h-fit border border-border/60">
          <div className="p-4 border-b border-border/60 flex items-center justify-between">
            <h3 className="font-semibold text-sm">Memo Categories</h3>
            <List className="h-4 w-4 text-muted-foreground" />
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
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search memories..."
                className="pl-9 h-10"
              />
            </div>

            <Select value={mediaTypeSelect} onValueChange={(v) => setMediaTypeSelect(v as any)}>
              <SelectTrigger className="h-10 w-40"><SelectValue placeholder="All Media Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Media Type</SelectItem>
                <SelectItem value="photo">Photos</SelectItem>
                <SelectItem value="video">Videos</SelectItem>
              </SelectContent>
            </Select>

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
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filtered.map((item) => (
                <MediaTile key={item.id} item={item} onOpen={() => setSelected(item)} />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((item) => (
                <MediaRow key={item.id} item={item} onOpen={() => setSelected(item)} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Preview dialog */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          {selected && (
            <div>
              {selected.media_type === 'photo' ? (
                <img src={selected.url} alt={selected.title || 'School photo'} className="w-full max-h-[75vh] object-contain bg-black" />
              ) : (
                <video src={selected.url} controls className="w-full max-h-[75vh] bg-black" />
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

const MediaTile = ({ item, onOpen }: { item: SchoolMedia; onOpen: () => void }) => {
  const isVideo = item.media_type === 'video';
  const cover = item.cover_url || (isVideo ? undefined : item.url);
  return (
    <button
      onClick={onOpen}
      className="group relative aspect-square rounded-lg overflow-hidden bg-muted border border-border/60 text-left"
    >
      {cover ? (
        <img src={cover} alt={item.title || 'Memo'} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform" loading="lazy" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
          <Video className="h-8 w-8" />
        </div>
      )}
      {isVideo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-10 w-10 rounded-full bg-black/60 text-white flex items-center justify-center">
            <Play className="h-5 w-5 ml-0.5" />
          </div>
        </div>
      )}
      {item.title && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
          <p className="text-white text-xs font-medium truncate">{item.title}</p>
        </div>
      )}
    </button>
  );
};

const MediaRow = ({ item, onOpen }: { item: SchoolMedia; onOpen: () => void }) => {
  const isVideo = item.media_type === 'video';
  const cover = item.cover_url || (isVideo ? undefined : item.url);
  return (
    <button
      onClick={onOpen}
      className="w-full flex items-center gap-3 p-2 rounded-lg border border-border/60 bg-card hover:bg-muted/50 text-left"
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
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{item.title || 'Untitled'}</p>
        <p className="text-xs text-muted-foreground truncate">
          {item.event_name || item.album || (item.category ?? '').replace(/_/g, ' ')}
        </p>
      </div>
      {item.event_date && (
        <span className="text-xs text-muted-foreground shrink-0 hidden sm:inline-flex items-center gap-1">
          <Calendar className="h-3 w-3" /> {format(new Date(item.event_date), 'MMM d')}
        </span>
      )}
    </button>
  );
};

export default SchoolMemoTab;
