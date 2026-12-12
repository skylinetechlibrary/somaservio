import { useState } from 'react';
import { Heart, Forward as Share2, Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { SchoolMedia } from './types';

export interface MemoStats {
  likes: number;
  shares: number;
  downloads: number;
  liked: boolean;
}

interface Props {
  item: SchoolMedia;
  stats: MemoStats;
  userId: string | null;
  onStats: (mediaId: string, next: Partial<MemoStats>) => void;
  variant?: 'overlay' | 'plain';
}

export const MemoMediaActions = ({ item, stats, userId, onStats, variant = 'plain' }: Props) => {
  const [busy, setBusy] = useState(false);

  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); };

  async function toggleLike(e: React.MouseEvent) {
    stop(e);
    if (!userId) { toast.error('Sign in to like this'); return; }
    if (busy) return;
    setBusy(true);
    const liked = stats.liked;
    onStats(item.id, { liked: !liked, likes: Math.max(0, stats.likes + (liked ? -1 : 1)) });
    try {
      if (liked) {
        const { error } = await supabase
          .from('school_media_likes')
          .delete()
          .eq('media_id', item.id)
          .eq('user_id', userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('school_media_likes')
          .insert({ media_id: item.id, user_id: userId });
        if (error) throw error;
      }
    } catch (err: any) {
      onStats(item.id, { liked, likes: stats.likes });
      toast.error(err?.message || 'Could not update like');
    } finally {
      setBusy(false);
    }
  }

  async function share(e: React.MouseEvent) {
    stop(e);
    const url = item.url;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title || 'School memo', url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied');
      }
      onStats(item.id, { shares: stats.shares + 1 });
      await supabase.rpc('increment_school_media_stat', { _media_id: item.id, _stat: 'share' });
    } catch {
      /* user cancelled share */
    }
  }

  async function download(e: React.MouseEvent) {
    stop(e);
    if (!item.is_downloadable) {
      toast.info('Downloads are disabled for this item by the school');
      return;
    }
    try {
      const res = await fetch(item.url);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = (item.title || 'memo').replace(/[^\w.-]+/g, '-');
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
      onStats(item.id, { downloads: stats.downloads + 1 });
      await supabase.rpc('increment_school_media_stat', { _media_id: item.id, _stat: 'download' });
    } catch {
      window.open(item.url, '_blank', 'noopener');
    }
  }

  const base =
    variant === 'overlay'
      ? 'inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm hover:bg-black/75 transition-colors'
      : 'inline-flex items-center gap-1 rounded-full border border-border/60 px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted transition-colors';

  return (
    <div className="flex items-center gap-1.5" onClick={stop}>
      <button type="button" onClick={toggleLike} aria-label="Like" className={base}>
        <Heart className={`h-3.5 w-3.5 ${stats.liked ? 'fill-red-500 text-red-500' : ''}`} />
        {stats.likes}
      </button>
      <button type="button" onClick={share} aria-label="Share" className={base}>
        <Share2 className="h-3.5 w-3.5" />
        {stats.shares}
      </button>
      {item.is_downloadable && (
        <button type="button" onClick={download} aria-label="Download" className={base}>
          <Download className="h-3.5 w-3.5" />
          {stats.downloads}
        </button>
      )}
    </div>
  );
};
