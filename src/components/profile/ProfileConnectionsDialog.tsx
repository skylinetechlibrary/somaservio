import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import OptimizedImage from "@/components/OptimizedImage";
import VerifiedBadge from "@/components/VerifiedBadge";
import { getOptimizedImageUrl } from "@/lib/image-utils";

type Direction = "followers" | "following";
interface Props {
  ownerId: string; direction: Direction | null; viewerId?: string;
  onClose: () => void; onDirection: (direction: Direction) => void;
  states: Record<string, boolean>; pendingId: string | null;
  onFollow: (targetId: string, previous: boolean) => void;
}

export default function ProfileConnectionsDialog({ ownerId, direction, viewerId, onClose, onDirection, states, pendingId, onFollow }: Props) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { setSearch(""); setQuery(""); }, [ownerId, direction]);
  useEffect(() => { const timer = setTimeout(() => setQuery(search.trim().replace(/^@/, "")), 250); return () => clearTimeout(timer); }, [search]);
  const list = useInfiniteQuery({
    queryKey: ["profile-connections", ownerId, direction, viewerId, query],
    enabled: direction !== null,
    initialPageParam: 0,
    staleTime: 5 * 60 * 1000, gcTime: 10 * 60 * 1000, refetchOnWindowFocus: false,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("get_profile_connections", { _user_id: ownerId, _direction: direction || "followers", _search: query, _offset: pageParam, _limit: 30 });
      if (error) throw error;
      return data || [];
    },
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((count, page) => count + page.length, 0);
      return loaded < Number(last[0]?.total_count || 0) ? loaded : undefined;
    },
  });
  const rows = Array.from(new Map((list.data?.pages.flat() || []).map(row => [row.id, row])).values());
  return <Dialog open={direction !== null} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="top-auto bottom-0 flex max-h-[90dvh] translate-y-0 flex-col gap-3 rounded-t-lg p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-auto sm:top-1/2 sm:max-h-[80dvh] sm:-translate-y-1/2 sm:pb-4">
      <DialogHeader className="pr-7 text-left">
        <DialogTitle>{direction === "following" ? "Following" : "Followers"}</DialogTitle>
        <DialogDescription className="sr-only">Public profile connections</DialogDescription>
      </DialogHeader>
      <div className="flex gap-2" aria-label="Connection lists">
        {(["followers", "following"] as const).map(value => <Button key={value} variant={direction === value ? "secondary" : "ghost"} className="h-8" onClick={() => onDirection(value)}>{value === "followers" ? "Followers" : "Following"}</Button>)}
      </div>
      <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search connections" placeholder="Search name or @username" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <div className="min-h-40 min-w-0 overflow-y-auto overscroll-contain" aria-live="polite">
        {list.isPending && <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>}
        {list.isError && <div className="py-8 text-center"><p className="mb-2 text-sm text-muted-foreground">Could not load connections.</p><Button variant="outline" onClick={() => list.refetch()}>Try again</Button></div>}
        {!list.isPending && !list.isError && rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{query ? "No matching users" : "No connections yet"}</p>}
        {rows.map(row => {
          const name = `${row.first_name || ""} ${row.last_name || ""}`.trim() || row.username || "Member";
          const following = states[row.id] ?? row.is_following;
          return <div key={row.id} className="flex min-w-0 items-center gap-3 py-3">
            <Link to={`/profile/${row.id}`} onClick={onClose} aria-label={`Open ${name}'s profile`} className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-muted">
              <OptimizedImage src={getOptimizedImageUrl(row.avatar_url || "", { width: 96, quality: 80 })} alt={name} className="h-full w-full object-cover" fallback={<span className="flex h-full items-center justify-center text-sm font-semibold">{row.first_name?.[0]}{row.last_name?.[0]}</span>} />
            </Link>
            <div className="min-w-0 flex-1"><div className="flex min-w-0 items-center gap-1"><Link to={`/profile/${row.id}`} onClick={onClose} className="truncate text-sm font-semibold">{name}</Link><VerifiedBadge isVerified={row.is_verified} className="shrink-0" /></div><Link to={`/profile/${row.id}`} onClick={onClose} className="block truncate text-xs text-muted-foreground">@{row.username || "member"}</Link></div>
            {row.id !== viewerId && <Button variant={following ? "outline" : "default"} className="h-8 w-24 shrink-0 px-2 text-xs" disabled={pendingId !== null} onClick={() => onFollow(row.id, following)}>{pendingId === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : following ? "Following" : "Follow"}</Button>}
          </div>;
        })}
        {list.hasNextPage && <Button variant="ghost" className="mt-2 w-full" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>{list.isFetchingNextPage ? "Loading…" : "Load more"}</Button>}
      </div>
    </DialogContent>
  </Dialog>;
}