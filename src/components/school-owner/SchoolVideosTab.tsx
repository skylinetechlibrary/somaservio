import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Video as VideoIcon, ExternalLink, BarChart3, List, LayoutGrid, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import PaginationControls from '@/components/ui/pagination-controls';
import { usePagination, MANAGEMENT_PAGE_SIZE } from '@/hooks/usePagination';

interface Props { schoolId: string }

interface VideoRow {
  id: string;
  title: string;
  thumbnail_url: string | null;
  status: string | null;
  visibility: string | null;
  views_count: number | null;
  created_at: string;
  user_id: string | null;
}

/**
 * School Dashboard → Videos.
 * Shows the school's FULL video collection (admin uploads AND teacher uploads),
 * with uploader attribution. No admin/teacher split here — that lives in Studio.
 */
export const SchoolVideosTab = ({ schoolId }: Props) => {
  const navigate = useNavigate();
  const [view, setView] = useState<'grid' | 'list'>('list');
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [adminIds, setAdminIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'admin' | 'teachers'>('all');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [vidsRes, adminsRes] = await Promise.all([
        supabase
          .from('videos')
          .select('id,title,thumbnail_url,status,visibility,views_count,created_at,user_id,deleted')
          .eq('school_id', schoolId)
          .eq('deleted', false)
          .order('created_at', { ascending: false }),
        (supabase as any).rpc('school_admin_user_ids', { _school_id: schoolId }),
      ]);
      if (!active) return;
      const rows = ((vidsRes.data as any[]) || []) as VideoRow[];
      setVideos(rows);
      setAdminIds((((adminsRes as any)?.data as any[]) || [])
        .map((r: any) => (typeof r === 'string' ? r : r.user_id)).filter(Boolean));

      const ids = Array.from(new Set(rows.map(v => v.user_id).filter(Boolean))) as string[];
      if (ids.length) {
        const { data: profs } = await supabase
          .from('profiles').select('id, first_name, last_name, title_at_workplace').in('id', ids);
        const map: Record<string, string> = {};
        (profs || []).forEach((p: any) => {
          const n = `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim();
          map[p.id] = p.title_at_workplace ? `${p.title_at_workplace} ${n}`.trim() : n;
        });
        if (active) setNames(map);
      } else setNames({});
      setLoading(false);
    })();
    return () => { active = false; };
  }, [schoolId]);

  const filtered = useMemo(() => videos.filter(v => {
    const matchSearch = (v.title || '').toLowerCase().includes(search.toLowerCase());
    const byAdmin = !!v.user_id && adminIds.includes(v.user_id);
    const matchFilter = filter === 'all' || (filter === 'admin' ? byAdmin : !byAdmin);
    return matchSearch && matchFilter;
  }), [videos, search, filter, adminIds]);

  const { page, setPage, totalPages, pageItems, total } = usePagination(filtered, {
    pageSize: MANAGEMENT_PAGE_SIZE,
    resetKey: `${schoolId}:${search}:${filter}:${filtered.length}`,
  });

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Videos ({videos.length})</h2>
      </div>

      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search videos..." className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filter} onValueChange={v => setFilter(v as any)}>
          <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All uploads</SelectItem>
            <SelectItem value="admin">Admin uploads</SelectItem>
            <SelectItem value="teachers">Teachers' uploads</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex rounded-md border">
          <Button variant={view === 'list' ? 'secondary' : 'ghost'} size="icon" className="h-9 w-9 rounded-r-none" onClick={() => setView('list')} title="List view">
            <List className="h-4 w-4" />
          </Button>
          <Button variant={view === 'grid' ? 'secondary' : 'ghost'} size="icon" className="h-9 w-9 rounded-l-none" onClick={() => setView('grid')} title="Grid view">
            <LayoutGrid className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <VideoIcon className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">
              {videos.length === 0 ? 'No school videos yet.' : 'No videos match your filter.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {view === 'grid' ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {pageItems.map((v: VideoRow) => {
                const byAdmin = !!v.user_id && adminIds.includes(v.user_id);
                return (
                  <Card key={v.id} className="overflow-hidden">
                    <a href={`/videos?v=${v.id}`} target="_blank" rel="noopener noreferrer" className="block aspect-video bg-muted">
                      {v.thumbnail_url
                        ? <img src={v.thumbnail_url} alt={v.title} loading="lazy" className="h-full w-full object-cover" />
                        : <div className="flex h-full w-full items-center justify-center"><VideoIcon className="h-6 w-6 text-muted-foreground" /></div>}
                    </a>
                    <CardContent className="space-y-1 p-3">
                      <p className="truncate text-sm font-medium">{v.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={byAdmin ? 'default' : 'secondary'} className="text-[10px]">{byAdmin ? 'Admin' : 'Teacher'}</Badge>
                        {v.status && <Badge variant="outline" className="text-[10px]">{v.status}</Badge>}
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {v.user_id ? `By: ${names[v.user_id] || '—'} • ` : ''}{new Date(v.created_at).toLocaleDateString()}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Eye className="h-3 w-3" /> {v.views_count ?? 0}
                        </span>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/studio/analytics?video=${v.id}`)} title="View analytics">
                          <BarChart3 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
          <div className="space-y-2">
            {pageItems.map((v: VideoRow) => {
              const byAdmin = !!v.user_id && adminIds.includes(v.user_id);
              return (
                <Card key={v.id}>
                  <CardContent className="py-3 px-4 flex items-center gap-3">
                    <div className="h-12 w-20 shrink-0 overflow-hidden rounded bg-muted">
                      {v.thumbnail_url
                        ? <img src={v.thumbnail_url} alt={v.title} loading="lazy" className="h-full w-full object-cover" />
                        : <div className="flex h-full w-full items-center justify-center"><VideoIcon className="h-4 w-4 text-muted-foreground" /></div>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">{v.title}</span>
                        <Badge variant={byAdmin ? 'default' : 'secondary'} className="text-[10px]">
                          {byAdmin ? 'Admin' : 'Teacher'}
                        </Badge>
                        {v.status && <Badge variant="outline" className="text-[10px]">{v.status}</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {v.user_id && <span>By: {names[v.user_id] || '—'} • </span>}
                        <span>{v.views_count ?? 0} views</span>
                        <span> • {new Date(v.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/studio/analytics?video=${v.id}`)} title="View analytics">
                        <BarChart3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button asChild variant="ghost" size="icon" className="h-7 w-7">
                        <a href={`/videos?v=${v.id}`} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          )}
          <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} totalItems={total} pageSize={MANAGEMENT_PAGE_SIZE} />
        </>
      )}
    </div>
  );
};
