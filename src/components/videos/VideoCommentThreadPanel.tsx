import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import OptimizedImage from "@/components/OptimizedImage";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Heart, Send, MoreHorizontal, Trash2, ChevronDown, ChevronUp, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { commentThreads, removeCommentThread } from "@/lib/video-comment-threads";
import { publishVideoCommentCount } from "@/hooks/useVideoCommentCounts";
import { fetchPublicProfiles } from "@/lib/public-profiles";

type CommentRow = {
  id: string; video_id: string; user_id: string; parent_id: string | null;
  content: string; likes_count: number; created_at: string; is_hidden: boolean | null;
};
type Identity = { id: string; first_name: string | null; last_name: string | null; avatar_url: string | null };

export default function VideoCommentThreadPanel({ videoId, currentUser, onCountChange, showHeading = false }: {
  videoId: string; currentUser: User | null; onCountChange?: (count: number) => void; showHeading?: boolean;
}) {
  const [rows, setRows] = useState<CommentRow[]>([]);
  const [people, setPeople] = useState<Map<string, Identity>>(new Map());
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<CommentRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(new Set<string>());
  const input = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const callback = useRef(onCountChange);
  callback.current = onCountChange;
  const threads = useMemo(() => commentThreads(rows), [rows]);
  const load = useCallback(async () => {
    const request = ++generation.current;
    try {
      const all: CommentRow[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("video_comments").select("*").eq("video_id", videoId)
          .eq("is_hidden", false).order("created_at", { ascending: true }).order("id").range(offset, offset + 499);
        if (error) throw error;
        all.push(...(data || []));
        if (!data || data.length < 500) break;
      }
      const ids = [...new Set(all.map(row => row.user_id))];
      const [identities, likes] = await Promise.all([
        ids.length ? fetchPublicProfiles(ids) : Promise.resolve({ data: [] }),
        currentUser ? supabase.from("video_comment_likes").select("comment_id, video_comments!inner(video_id)").eq("user_id", currentUser.id).eq("video_comments.video_id", videoId) : Promise.resolve({ data: [], error: null }),
      ]);
      if (likes.error) throw likes.error;
      if (request !== generation.current) return;
      setRows(all); setPeople(new Map((identities.data || []).map(person => [person.id, person])));
      setLiked(new Set((likes.data || []).map(like => like.comment_id)));
      setFailed(false); callback.current?.(all.length); publishVideoCommentCount(videoId, all.length);
    } catch { if (request === generation.current) setFailed(true); }
    finally { if (request === generation.current) setLoading(false); }
  }, [videoId, currentUser?.id]);

  useEffect(() => {
    setRows([]); setExpanded(new Set()); setReplyTo(null); setText(""); setLoading(true);
    void load();
    const channel = supabase.channel(`video-comments-${videoId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "video_comments", filter: `video_id=eq.${videoId}` }, () => { if (!busy.current.size) void load(); }).subscribe();
    const interval = window.setInterval(() => { if (!busy.current.size && !document.hidden) void load(); }, 15000);
    return () => { generation.current++; window.clearInterval(interval); void supabase.removeChannel(channel); };
  }, [load, videoId]);

  const submit = async () => {
    if (!currentUser) { toast.error("Please login to comment"); return; }
    if (!text.trim() || busy.current.has("submit")) return;
    busy.current.add("submit"); setSubmitting(true);
    const request = generation.current;
    try {
      const { data, error } = await supabase.from("video_comments").insert({ video_id: videoId, user_id: currentUser.id, content: text.trim(), parent_id: replyTo?.id || null }).select("*").single();
      if (error) throw error;
      if (request !== generation.current) return;
      const next = [...rows.filter(row => row.id !== data.id), data];
      setRows(next); callback.current?.(next.length); publishVideoCommentCount(videoId, next.length); setText(""); setReplyTo(null);
      busy.current.delete("submit"); void load();
    } catch (error: any) {
      const restricted = /restricted by this creator/i.test(String(error?.message ?? "")) || error?.hint === "COMMENT_RESTRICTED";
      toast.error(restricted ? "Your comment contains a word this creator does not allow. Please edit it and try again." : "Could not send your comment. Please try again.");
    }
    finally { busy.current.delete("submit"); setSubmitting(false); }
  };
  const toggleLike = async (comment: CommentRow) => {
    if (!currentUser) { toast.error("Please login to like comments"); return; }
    if (busy.current.has(comment.id)) return;
    busy.current.add(comment.id);
    const wasLiked = liked.has(comment.id);
    setLiked(previous => { const next = new Set(previous); if (wasLiked) next.delete(comment.id); else next.add(comment.id); return next; });
    setRows(previous => previous.map(row => row.id === comment.id ? { ...row, likes_count: Math.max(0, row.likes_count + (wasLiked ? -1 : 1)) } : row));
    try {
      const { data, error } = await supabase.rpc("set_video_comment_like", { p_comment_id: comment.id, p_liked: !wasLiked });
      if (error) throw error;
      const result = data?.[0];
      if (result) setRows(previous => previous.map(row => row.id === comment.id ? { ...row, likes_count: result.likes_count } : row));
    } catch {
      setLiked(previous => { const next = new Set(previous); if (wasLiked) next.add(comment.id); else next.delete(comment.id); return next; });
      setRows(previous => previous.map(row => row.id === comment.id ? { ...row, likes_count: comment.likes_count } : row));
      toast.error("Could not update this like");
    } finally { busy.current.delete(comment.id); void load(); }
  };
  const remove = async (id: string) => {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    try {
      const { data, error } = await supabase.from("video_comments").delete().eq("id", id).eq("user_id", currentUser?.id || "").select("id");
      if (error || !data?.length) throw error || new Error("Not deleted");
      const next = removeCommentThread(rows, id); setRows(next); callback.current?.(next.length); publishVideoCommentCount(videoId, next.length);
      if (replyTo && !next.some(row => row.id === replyTo.id)) setReplyTo(null);
    } catch { toast.error("Could not delete this comment"); }
    finally { busy.current.delete(id); void load(); }
  };
  const renderComment = (comment: CommentRow, isReply = false) => {
    const person = people.get(comment.user_id);
    const name = [person?.first_name, person?.last_name].filter(Boolean).join(" ") || "SOMA member";
    return <div className={cn("flex min-w-0 gap-2.5", isReply && "ml-10")} key={comment.id}>
      {person?.avatar_url ? <OptimizedImage src={person.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full" fallback={<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs">{name[0]}</span>} /> : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs">{name[0]}</span>}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold break-words">{name}</p>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{comment.content}</p>
        <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <span>{formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}</span>
          <Button variant="ghost" size="sm" className="h-8 px-1 text-xs" onClick={() => { if (!currentUser) { toast.error("Please login to reply"); return; } setReplyTo(comment); input.current?.focus(); }}>Reply</Button>
          {currentUser?.id === comment.user_id && <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Comment options"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem className="text-destructive" onClick={() => void remove(comment.id)}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
        </div>
      </div>
      <Button variant="ghost" size="sm" aria-label={`Like comment by ${name}`} aria-pressed={liked.has(comment.id)} onClick={() => void toggleLike(comment)} className={cn("h-12 w-9 shrink-0 flex-col gap-0.5 px-0 text-xs text-muted-foreground", liked.has(comment.id) && "text-destructive")}><Heart className={cn("h-4 w-4", liked.has(comment.id) && "fill-current")} />{comment.likes_count || 0}</Button>
    </div>;
  };
  return <section aria-label="Video comments" data-scrollable className="video-surface-theme flex h-full min-h-0 flex-col bg-background text-foreground">
    {showHeading && <h2 className="shrink-0 border-b px-4 py-3 text-center text-sm font-semibold" aria-live="polite">{rows.length} Comments</h2>}
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
      {loading ? <div role="status" className="py-8 text-center text-sm text-muted-foreground">Loading comments…</div> : failed ? <div className="py-6 text-center"><p className="text-sm text-muted-foreground">Could not load comments</p><Button variant="ghost" onClick={() => void load()}>Try again</Button></div> : !threads.length ? <p className="py-8 text-center text-sm text-muted-foreground">No comments yet. Be the first!</p> : <div className="space-y-4">{threads.slice().reverse().map(({ comment, replies }) => <div key={comment.id}>
        {renderComment(comment)}
        {!!replies.length && <Button variant="ghost" size="sm" className="ml-10 h-8 gap-1 px-0 text-xs text-muted-foreground" aria-expanded={expanded.has(comment.id)} onClick={() => setExpanded(previous => { const next = new Set(previous); if (next.has(comment.id)) next.delete(comment.id); else next.add(comment.id); return next; })}>{expanded.has(comment.id) ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}{expanded.has(comment.id) ? "Hide replies" : `View replies (${replies.length})`}</Button>}
        {expanded.has(comment.id) && <div className="mt-2 space-y-3">{replies.map(reply => renderComment(reply, true))}</div>}
      </div>)}</div>}
    </div>
    {replyTo && <div className="flex shrink-0 items-center justify-between gap-2 bg-muted px-4 text-xs text-muted-foreground"><span className="truncate">Replying to {people.get(replyTo.user_id)?.first_name || "comment"}</span><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Cancel reply" onClick={() => setReplyTo(null)}><X className="h-3 w-3" /></Button></div>}
    <form className="flex shrink-0 items-center gap-2 border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <Input ref={input} aria-label={replyTo ? "Write a reply" : "Add a comment"} placeholder={!currentUser ? "Login to comment" : replyTo ? "Write a reply..." : "Add a comment..."} value={text} onChange={event => setText(event.target.value)} disabled={!currentUser || submitting} className="min-w-0 flex-1" />
      <Button type="submit" size="icon" aria-label="Send comment" disabled={!currentUser || !text.trim() || submitting} className="shrink-0"><Send className="h-4 w-4" /></Button>
    </form>
  </section>;
}