import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Heart, MessageCircle, Star } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { SchoolReview } from './types';

interface Reply {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  user?: { first_name?: string | null; last_name?: string | null; avatar_url?: string | null } | null;
}

interface Props {
  review: SchoolReview;
  schoolId: string;
  currentUserId?: string | null;
  onOpenProfile: (userId: string) => void;
  onExpand: () => void;
}

export const SchoolReviewItem = ({ review, schoolId, currentUserId, onOpenProfile, onExpand }: Props) => {
  const [likeCount, setLikeCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [showReplies, setShowReplies] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const isLong = (review.content || '').length > 60;

  const loadLikes = async () => {
    // Who liked a review is private; the total comes from a counts-only function.
    const [{ data: counts }, mine] = await Promise.all([
      supabase.rpc('get_school_review_like_counts', { _review_ids: [review.id] }),
      currentUserId
        ? supabase.from('school_review_likes').select('id').eq('review_id', review.id).eq('user_id', currentUserId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    setLikeCount(Number((counts as any[] | null)?.[0]?.likes_count) || 0);
    setLiked(!!mine.data);
  };

  const loadReplies = async () => {
    const { data } = await supabase
      .from('school_review_replies')
      .select('id, user_id, content, created_at')
      .eq('review_id', review.id)
      .order('created_at', { ascending: true });

    const rows = (data || []) as Reply[];
    const ids = Array.from(new Set(rows.map((r) => r.user_id)));
    if (ids.length) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, avatar_url')
        .in('id', ids);
      const map = new Map((profiles || []).map((p: any) => [p.id, p]));
      rows.forEach((r) => { r.user = map.get(r.user_id) || null; });
    }
    setReplies(rows);
  };

  useEffect(() => {
    loadLikes();
    loadReplies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review.id, currentUserId]);

  const toggleLike = async () => {
    if (!currentUserId) {
      toast.error('Please sign in to like reviews');
      return;
    }
    if (liked) {
      setLiked(false);
      setLikeCount((c) => Math.max(0, c - 1));
      await supabase.from('school_review_likes').delete().eq('review_id', review.id).eq('user_id', currentUserId);
    } else {
      setLiked(true);
      setLikeCount((c) => c + 1);
      const { error } = await supabase.from('school_review_likes').insert({ review_id: review.id, user_id: currentUserId });
      if (error) {
        setLiked(false);
        setLikeCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const submitReply = async () => {
    if (!currentUserId) {
      toast.error('Please sign in to reply');
      return;
    }
    if (!replyText.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('school_review_replies').insert({
      review_id: review.id,
      school_id: schoolId,
      user_id: currentUserId,
      content: replyText.trim(),
    });
    setBusy(false);
    if (error) {
      toast.error('Failed to post reply');
      return;
    }
    setReplyText('');
    setShowReplies(true);
    loadReplies();
  };

  return (
    <div className="flex gap-3 min-w-0">
      <button type="button" onClick={() => onOpenProfile(review.user_id)} className="shrink-0" aria-label="View profile">
        <Avatar className="h-9 w-9">
          <AvatarImage src={review.user?.avatar_url || undefined} />
          <AvatarFallback>{(review.user?.first_name?.[0] || 'U').toUpperCase()}</AvatarFallback>
        </Avatar>
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenProfile(review.user_id)}
            className="font-medium text-sm truncate hover:underline text-left"
          >
            {review.user?.first_name} {review.user?.last_name}
          </button>
          <span className="text-[11px] text-muted-foreground shrink-0">
            {format(new Date(review.created_at), 'MMM d, yyyy')}
          </span>
        </div>
        <div className="flex items-center gap-0.5 mt-0.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />
          ))}
        </div>
        <p className="text-sm text-muted-foreground mt-1 break-words line-clamp-2 md:line-clamp-1">
          {review.content}
        </p>
        {isLong && (
          <button type="button" onClick={onExpand} className="text-xs text-primary font-medium hover:underline mt-0.5">
            ... More
          </button>
        )}

        {/* Actions */}
        <div className="flex items-center gap-4 mt-1.5">
          <button
            type="button"
            onClick={toggleLike}
            className={`inline-flex items-center gap-1 text-xs ${liked ? 'text-rose-500' : 'text-muted-foreground'} hover:text-rose-500`}
          >
            <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
            {likeCount}
          </button>
          <button
            type="button"
            onClick={() => setShowReplies((s) => !s)}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {replies.length} {replies.length === 1 ? 'Reply' : 'Replies'}
          </button>
        </div>

        {showReplies && (
          <div className="mt-2 space-y-2 border-l pl-3">
            {replies.map((r) => (
              <div key={r.id} className="flex gap-2">
                <Avatar className="h-6 w-6 shrink-0">
                  <AvatarImage src={r.user?.avatar_url || undefined} />
                  <AvatarFallback className="text-[10px]">{(r.user?.first_name?.[0] || 'U').toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">
                    {r.user?.first_name} {r.user?.last_name}
                    <span className="ml-2 font-normal text-muted-foreground">
                      {format(new Date(r.created_at), 'MMM d')}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground break-words">{r.content}</p>
                </div>
              </div>
            ))}
            <div className="flex gap-2">
              <Textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                rows={1}
                className="min-h-[36px] resize-none text-xs"
              />
              <Button size="sm" onClick={submitReply} disabled={busy || !replyText.trim()}>
                Reply
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SchoolReviewItem;
