import { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreVertical, Smile, Download, Play, Pause } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Message } from '@/hooks/useMessaging';
import ShareCard from '@/components/share/ShareCard';
import { parseShareMessage } from '@/lib/share/shareContent';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  onAddReaction: (messageId: string, reaction: string) => void;
  onRemoveReaction: (messageId: string, reaction: string) => void;
  onDelete: (messageId: string, forEveryone: boolean) => void;
  onEdit?: (messageId: string, newContent: string) => void;
  showReadReceipts?: boolean;
}

const REACTIONS = ['❤️', '😂', '👍', '😮', '😢', '🔥'];

export const MessageBubble = ({
  message,
  isOwn,
  onAddReaction,
  onRemoveReaction,
  onDelete,
  onEdit,
  showReadReceipts = false,
}: MessageBubbleProps) => {
  const [showReactions, setShowReactions] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [isHighlighted, setIsHighlighted] = useState(false);

  const handleEdit = () => {
    if (onEdit && editContent.trim() && editContent !== message.content) {
      onEdit(message.id, editContent);
      setIsEditing(false);
    } else {
      setIsEditing(false);
      setEditContent(message.content);
    }
  };

  const canEdit = isOwn && message.message_type === 'text' && !message.edited_at;
  const messageAge = Date.now() - new Date(message.created_at).getTime();
  const canEditBasedOnTime = messageAge < 3 * 60 * 1000;

  const handleLongPress = () => {
    setIsHighlighted(true);
  };

  const renderMedia = () => {
    if (message.message_type === 'image' && message.media_url) {
      return (
        <img
          src={message.media_url}
          alt="Shared image"
          className="max-w-sm rounded-lg cursor-pointer hover:opacity-90"
          onClick={() => window.open(message.media_url, '_blank')}
        />
      );
    }

    if (message.message_type === 'voice' && message.media_url) {
      return (
        <div className="flex items-center gap-2 bg-muted p-3 rounded-lg">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              const audio = new Audio(message.media_url);
              audio.play();
              setIsPlaying(true);
              audio.onended = () => setIsPlaying(false);
            }}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          <div className="flex-1">
            <div className="h-1 bg-primary/20 rounded-full">
              <div className="h-full w-0 bg-primary rounded-full animate-pulse" />
            </div>
          </div>
          <span className="text-xs text-muted-foreground">
            {message.voice_duration ? `${message.voice_duration}s` : '0:00'}
          </span>
        </div>
      );
    }

    if (message.message_type === 'file' && message.media_url) {
      return (
        <a
          href={message.media_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 bg-muted p-3 rounded-lg hover:bg-muted/80"
        >
          <Download className="h-4 w-4" />
          <div className="flex-1">
            <p className="text-sm font-medium">{message.file_name}</p>
            <p className="text-xs text-muted-foreground">
              {message.file_size ? `${(message.file_size / 1024).toFixed(2)} KB` : 'Unknown size'}
            </p>
          </div>
        </a>
      );
    }

    return null;
  };

  const groupedReactions = message.reactions?.reduce((acc, r) => {
    if (!acc[r.reaction]) {
      acc[r.reaction] = [];
    }
    acc[r.reaction].push(r);
    return acc;
  }, {} as Record<string, typeof message.reactions>);

  return (
    <div
      className={`flex gap-2 mb-4 ${isOwn ? 'justify-end' : 'justify-start'}`}
      onTouchStart={() => {
        const timer = setTimeout(handleLongPress, 500);
        const cancel = () => clearTimeout(timer);
        document.addEventListener('touchend', cancel, { once: true });
        document.addEventListener('touchmove', cancel, { once: true });
      }}
      onClick={() => {
        if (isHighlighted) setIsHighlighted(false);
      }}
    >
      {!isOwn && message.sender && (
        <Avatar className="h-8 w-8">
          <AvatarImage src={message.sender.avatar_url} />
          <AvatarFallback>
            {message.sender.first_name[0]}
            {message.sender.last_name[0]}
          </AvatarFallback>
        </Avatar>
      )}

      <div className={`max-w-[70%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
        <div
          className={`rounded-2xl px-4 py-2 ${
            isOwn
              ? 'bg-primary text-primary-foreground rounded-br-none'
              : 'bg-muted text-foreground rounded-bl-none'
          } ${isHighlighted ? 'ring-2 ring-accent' : ''}`}
        >
          {!isOwn && message.sender && (
            <p className="text-xs font-semibold mb-1">
              {message.sender.first_name} {message.sender.last_name}
            </p>
          )}

          {renderMedia()}

          {message.message_type === 'share' && (() => {
            const shared = parseShareMessage(message.content);
            return shared ? <ShareCard meta={shared} /> : <p className="text-sm">Shared content</p>;
          })()}

          {message.message_type === 'text' &&
            (isEditing ? (
              <div className="space-y-2">
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full p-2 border rounded-md text-sm resize-none bg-background text-foreground"
                  rows={3}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleEdit}>
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setEditContent(message.content);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              message.content && (
                <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
              )
            ))}

          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs opacity-70">
              {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
            </span>
            {message.edited_at && <span className="text-xs opacity-70 italic">(edited)</span>}

            {isOwn && showReadReceipts && message.read_by && message.read_by.length > 0 && (
              <span className="text-xs opacity-70">· Seen by {message.read_by.length}</span>
            )}
            {isOwn && !showReadReceipts && message.read_by && message.read_by.length > 0 && (
              <span className="text-blue-500 text-xs">✓✓</span>
            )}
          </div>
        </div>

        {/* Reactions */}
        {groupedReactions && Object.keys(groupedReactions).length > 0 && (
          <div className="flex gap-1 mt-1 flex-wrap">
            {Object.entries(groupedReactions).map(([reaction, users]) => (
              <button
                key={reaction}
                onClick={() => onRemoveReaction(message.id, reaction)}
                className="bg-background border rounded-full px-2 py-0.5 text-xs flex items-center gap-1 hover:bg-muted"
              >
                <span>{reaction}</span>
                <span className="text-muted-foreground">{users.length}</span>
              </button>
            ))}
          </div>
        )}

        {/* Actions - only show when highlighted */}
        {isHighlighted && (
          <div className="flex items-center gap-1 mt-1 animate-in fade-in duration-200">
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0"
              onClick={(e) => {
                e.stopPropagation();
                setShowReactions(!showReactions);
              }}
            >
              <Smile className="h-3 w-3" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost" className="h-6 w-6 p-0">
                  <MoreVertical className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {canEdit && canEditBasedOnTime && (
                  <DropdownMenuItem onClick={() => setIsEditing(true)}>
                    Edit message
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => onDelete(message.id, false)}>
                  Delete for me
                </DropdownMenuItem>
                {isOwn && (
                  <DropdownMenuItem onClick={() => onDelete(message.id, true)}>
                    Delete for everyone
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* Reaction picker */}
        {showReactions && (
          <div className="flex gap-1 bg-background border rounded-lg p-2 mt-1">
            {REACTIONS.map((reaction) => (
              <button
                key={reaction}
                onClick={() => {
                  onAddReaction(message.id, reaction);
                  setShowReactions(false);
                  setIsHighlighted(false);
                }}
                className="text-lg hover:scale-125 transition-transform"
              >
                {reaction}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
