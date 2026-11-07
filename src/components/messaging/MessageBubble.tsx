import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreVertical, Smile, Download, Check, CheckCheck, Clock, Mic, Reply, Loader2, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Message, ChatIdentity } from '@/hooks/useMessaging';
import { messageStatus, swipeReplyOffset, SWIPE_REPLY_THRESHOLD } from '@/lib/messaging-rules';
import { resolveMessageMedia, messageMediaObjectUrl, messageVoicePeaks, downloadMessageMedia } from '@/lib/messaging-media';
import OptimizedImage from '@/components/OptimizedImage';
import ShareCard from '@/components/share/ShareCard';
import { parseShareMessage } from '@/lib/share/shareContent';
import { VoicePlayer } from './VoicePlayer';

const REACTIONS = ['❤️', '😂', '👍', '😮', '😢', '🔥'];
interface Props { message: Message; isOwn: boolean; onAddReaction: (id: string, r: string) => void; onRemoveReaction: (id: string, r: string) => void; onDelete: (id: string, everyone: boolean) => void; onEdit?: (id: string, text: string) => void; showReadReceipts?: boolean; onReply?: (message: Message) => void; onForward?: (message: Message) => void; onRetry?: (message: Message) => void; currentUserId?: string; selfIdentity?: ChatIdentity }

function VoiceAvatar({ identity, userId }: { identity?: ChatIdentity; userId: string }) {
  return (
    <Link to={`/profile/${userId}`} aria-label="View sender profile" className="relative block h-10 w-10" onClick={e => e.stopPropagation()}>
      <span className="block h-10 w-10 rounded-full overflow-hidden bg-muted grid place-items-center">
        {identity?.avatar_url ? <OptimizedImage src={identity.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="text-xs">{identity?.first_name?.[0]}{identity?.last_name?.[0]}</span>}
      </span>
      <Mic className="absolute -bottom-0.5 -left-1 h-4 w-4 chat-read" aria-hidden />
    </Link>
  );
}

const fileExtension = (name?: string) => (name?.split('.').pop() || 'file').slice(0, 4).toUpperCase();
const fileSize = (bytes = 0) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const MessageBubble = ({ message, isOwn, onAddReaction, onRemoveReaction, onDelete, onEdit, onReply, onForward, onRetry, currentUserId, selfIdentity }: Props) => {
  const [highlight, setHighlight] = useState(false), [reactions, setReactions] = useState(false), [editing, setEditing] = useState(false), [text, setText] = useState(message.content);
  const [url, setUrl] = useState(''), [error, setError] = useState(false), [peaks, setPeaks] = useState<number[]>(), [viewer, setViewer] = useState(false), [downloading, setDownloading] = useState(false);
  const [offset, setOffset] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const swipe = useRef<{ x: number; y: number; id: number; active: boolean } | null>(null), swiped = useRef(false);
  const status = messageStatus(message); const shared = message.message_type === 'share' ? parseShareMessage(message.content) : null;
  const voice = message.message_type === 'voice'; const video = message.message_type === 'file' && /\.(mp4|mov|webm)$/i.test(message.file_name || '');
  const isDocument = message.message_type === 'file' && !video;
  const ready = !!message.media_url && !message.pending && !message.failed && !message.deleted_for_everyone;

  const load = () => {
    if (!message.media_url) return;
    setError(false);
    const media = message.media_url;
    // Photos and voice notes are fetched privately and shown from a local in-page address; videos stream from a short-lived signed address.
    const request = video ? resolveMessageMedia(media) : messageMediaObjectUrl(media);
    return request.then(u => { setUrl(u); if (voice) void messageVoicePeaks(media).then(setPeaks).catch(() => undefined); }).catch(() => setError(true));
  };
  useEffect(() => {
    let alive = true; setUrl(''); setError(false);
    if (ready && !isDocument) {
      const media = message.media_url!;
      (video ? resolveMessageMedia(media) : messageMediaObjectUrl(media))
        .then(u => { if (!alive) return; setUrl(u); if (voice) void messageVoicePeaks(media).then(p => { if (alive) setPeaks(p); }).catch(() => undefined); })
        .catch(() => { if (alive) setError(true); });
    }
    return () => { alive = false; clearTimeout(timer.current); };
  }, [message.media_url, ready, isDocument, video, voice]);

  const download = async (event?: React.MouseEvent) => {
    event?.stopPropagation();
    if (!message.media_url || downloading) return;
    setDownloading(true);
    try { await downloadMessageMedia(message.media_url, message.file_name || (voice ? 'voice-message.webm' : 'attachment')); }
    catch { toast.error('Download failed. Please try again.'); }
    finally { setDownloading(false); }
  };

  const meta = (
    <span className="flex items-center gap-1 text-[10px] text-muted-foreground shrink-0">
      <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
      {message.edited_at && <span>edited</span>}
      {isOwn && <span aria-label={status} className={status === 'read' ? 'chat-read' : ''}>{status === 'sending' ? <Clock className="h-3 w-3" /> : status === 'failed' ? '!' : status === 'sent' ? <Check className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5" />}</span>}
    </span>
  );

  const endSwipe = () => {
    clearTimeout(timer.current);
    if (offset >= SWIPE_REPLY_THRESHOLD && !message.deleted_for_everyone && !message.failed) { onReply?.(message); navigator.vibrate?.(15); }
    swipe.current = null; setOffset(0);
  };

  return (
    <div
      className={`relative flex items-end py-1 select-none sm:select-text ${isOwn ? 'justify-end' : 'justify-start'}`}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={e => { if (e.button !== 0) return; swiped.current = false; swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId, active: true }; timer.current = setTimeout(() => setHighlight(true), 500); }}
      onPointerMove={e => {
        const start = swipe.current; if (!start?.active || start.id !== e.pointerId) return;
        const next = swipeReplyOffset(e.clientX - start.x, e.clientY - start.y);
        if (next === null) { start.active = false; clearTimeout(timer.current); setOffset(0); return; }
        if (next > 6) { clearTimeout(timer.current); swiped.current = true; }
        setOffset(next);
      }}
      onPointerUp={endSwipe}
      onPointerCancel={() => { clearTimeout(timer.current); swipe.current = null; setOffset(0); }}
    >
      {offset > 0 && <span aria-hidden className="absolute left-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-muted grid place-items-center" style={{ opacity: Math.min(1, offset / SWIPE_REPLY_THRESHOLD), transform: `translateY(-50%) scale(${0.6 + Math.min(1, offset / SWIPE_REPLY_THRESHOLD) * 0.4})` }}><Reply className="h-4 w-4" /></span>}
      <div className="flex flex-col max-w-[85%] sm:max-w-[76%] min-w-0" style={{ transform: offset ? `translateX(${offset}px)` : undefined, transition: offset ? 'none' : 'transform .18s ease-out' }}>
        <div className={`chat-bubble min-w-0 ${voice ? 'px-2 py-1.5' : 'px-3 py-2'}`} data-own={isOwn} onClick={() => { if (swiped.current) { swiped.current = false; return; } setHighlight(!highlight); }}>
          {message.deleted_for_everyone ? <p className="text-sm italic text-muted-foreground">Message deleted</p> : <>
            {message.forwarded && <p className="text-xs text-muted-foreground italic mb-1">Forwarded</p>}
            {!isOwn && !voice && message.sender && <Link to={`/profile/${message.sender_id}`} onClick={e => e.stopPropagation()} className="text-xs font-semibold text-primary">{message.sender.first_name} {message.sender.last_name}</Link>}
            {message.reply_preview && <div className="border-l-2 border-primary bg-muted/50 px-2 py-1 text-xs mb-1 truncate">{message.reply_preview.content || message.reply_preview.message_type}</div>}
            {message.media_url && !isDocument && !url && !error && !voice && <p className="text-xs text-muted-foreground">{message.failed ? 'Attachment not sent' : 'Loading attachment…'}</p>}
            {error && <Button variant="ghost" size="sm" onClick={e => { e.stopPropagation(); void load(); }}>Attachment unavailable · Retry</Button>}
            {url && message.message_type === 'image' && (
              <button type="button" className="block" aria-label="Open photo" onClick={e => { e.stopPropagation(); setViewer(true); }}>
                <OptimizedImage src={url} alt={message.file_name || 'Shared photo'} className="max-h-72 max-w-full object-contain rounded" />
              </button>
            )}
            {url && video && (
              <div onClick={e => e.stopPropagation()}>
                <video controls controlsList="nodownload" disablePictureInPicture playsInline preload="metadata" src={url} className="max-h-72 max-w-full rounded" onContextMenu={e => e.preventDefault()} />
                <button type="button" onClick={download} disabled={downloading} className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}{message.file_name} · {fileSize(message.file_size)}</button>
              </div>
            )}
            {voice && !error && (
              <VoicePlayer
                src={url || undefined}
                peaks={peaks}
                duration={message.voice_duration || 0}
                sidePosition={isOwn ? 'left' : 'right'}
                side={<VoiceAvatar identity={isOwn ? (message.sender || selfIdentity) : message.sender} userId={message.sender_id} />}
                meta={meta}
                onError={() => setError(true)}
              />
            )}
            {isDocument && message.media_url && (
              <button type="button" onClick={download} disabled={!ready || downloading} className="flex items-center gap-3 py-1 text-left w-full min-w-[200px]" aria-label={`Download ${message.file_name || 'file'}`}>
                <span className="relative h-11 w-9 shrink-0 rounded-sm bg-destructive text-destructive-foreground grid place-items-center">
                  {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : fileExtension(message.file_name) === 'PDF' ? <span className="text-[10px] font-bold">PDF</span> : <FileText className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium break-words [overflow-wrap:anywhere]">{message.file_name || 'File'}</span>
                  <span className="block text-xs text-muted-foreground">{fileSize(message.file_size)} • {fileExtension(message.file_name)}</span>
                </span>
                {!downloading && <Download className="h-4 w-4 shrink-0 text-muted-foreground" />}
              </button>
            )}
            {shared && <ShareCard meta={shared} />}
            {message.message_type === 'text' && (editing ? <div onClick={e => e.stopPropagation()}><textarea value={text} maxLength={10000} onChange={e => setText(e.target.value)} className="w-full bg-background text-foreground border rounded p-2" /><Button size="sm" onClick={() => { onEdit?.(message.id, text); setEditing(false); }}>Save</Button><Button variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button></div> : <p className="text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.content}</p>)}
          </>}
          {(!voice || message.deleted_for_everyone || error) && <div className="flex justify-end mt-1">{meta}</div>}
        </div>
        {!!message.reactions?.length && <div className="flex gap-1 flex-wrap">{[...new Set(message.reactions.map(r => r.reaction))].map(r => <Button size="sm" variant="outline" className="h-6 px-1.5 text-xs" key={r} onClick={() => message.reactions?.some(x => x.reaction === r && x.user_id === currentUserId) ? onRemoveReaction(message.id, r) : onAddReaction(message.id, r)}>{r} {message.reactions?.filter(x => x.reaction === r).length}</Button>)}</div>}
        {highlight && !message.deleted_for_everyone && <div className="flex gap-1 items-center"><Button variant="ghost" size="icon" className="h-7 w-7" aria-label="React to message" onClick={() => setReactions(!reactions)}><Smile className="h-4 w-4" /></Button><DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Message options"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent>{message.failed ? <DropdownMenuItem onClick={() => onRetry?.(message)}>Retry send</DropdownMenuItem> : <><DropdownMenuItem onClick={() => onReply?.(message)}>Reply</DropdownMenuItem><DropdownMenuItem onClick={() => onForward?.(message)}>Forward</DropdownMenuItem>{message.media_url && <DropdownMenuItem onClick={() => void download()}>Download</DropdownMenuItem>}{isOwn && message.message_type === 'text' && Date.now() - Date.parse(message.created_at) < 180000 && <DropdownMenuItem onClick={() => setEditing(true)}>Edit message</DropdownMenuItem>}<DropdownMenuItem onClick={() => onDelete(message.id, false)}>Delete for me</DropdownMenuItem>{isOwn && <DropdownMenuItem onClick={() => onDelete(message.id, true)}>Delete for everyone</DropdownMenuItem>}</>}</DropdownMenuContent></DropdownMenu></div>}
        {reactions && <div className="flex flex-wrap">{REACTIONS.map(r => <Button variant="ghost" size="icon" key={r} className="h-8 w-8" onClick={() => { onAddReaction(message.id, r); setReactions(false); }}>{r}</Button>)}</div>}
      </div>
      {message.message_type === 'image' && url && (
        <Dialog open={viewer} onOpenChange={setViewer}>
          <DialogContent className="max-w-3xl p-3 gap-3">
            <DialogTitle className="text-sm truncate pr-6">{message.file_name || 'Photo'}</DialogTitle>
            <DialogDescription className="sr-only">Shared photo</DialogDescription>
            <img src={url} alt={message.file_name || 'Shared photo'} className="max-h-[75vh] w-full object-contain rounded" />
            <Button variant="outline" className="self-end" onClick={() => void download()} disabled={downloading}>{downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Download</Button>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
