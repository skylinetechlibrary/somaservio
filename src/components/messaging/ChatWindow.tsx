import { useEffect, useRef } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ArrowLeft, MoreVertical, Users } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Message, Conversation } from '@/hooks/useMessaging';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';
import { usePresence } from '@/hooks/usePresence';

interface ChatWindowProps {
  conversation: Conversation;
  messages: Message[];
  currentUserId: string;
  onBack: () => void;
  onSend: (
    content: string,
    type?: 'text' | 'image' | 'voice' | 'file',
    mediaUrl?: string,
    fileName?: string,
    fileSize?: number,
    voiceDuration?: number
  ) => Promise<void>;
  onAddReaction: (messageId: string, reaction: string) => void;
  onRemoveReaction: (messageId: string, reaction: string) => void;
  onDeleteMessage: (messageId: string, forEveryone: boolean) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onBlockUser?: (userId: string) => void;
  onViewGroupInfo?: () => void;
}

export const ChatWindow = ({
  conversation,
  messages,
  currentUserId,
  onBack,
  onSend,
  onAddReaction,
  onRemoveReaction,
  onDeleteMessage,
  onEditMessage,
  onBlockUser,
  onViewGroupInfo,
}: ChatWindowProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingUsers = useTypingIndicator(conversation.id);

  const otherParticipant = conversation.participants.find((p) => p.user_id !== currentUserId);
  const { isOnline } = usePresence(otherParticipant?.user_id || null);

  const displayName = conversation.is_group
    ? conversation.name
    : otherParticipant?.user
    ? `${otherParticipant.user.first_name} ${otherParticipant.user.last_name}`
    : 'Unknown User';

  const displayAvatar = conversation.is_group
    ? conversation.avatar_url
    : otherParticipant?.user?.avatar_url;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex flex-col h-full w-full min-h-0">
      {/* Header */}
      <div className="border-b p-4 flex items-center gap-3 flex-shrink-0">
        <Button size="icon" variant="ghost" onClick={onBack} className="md:hidden">
          <ArrowLeft className="h-5 w-5" />
        </Button>

        <div className="relative">
          <Avatar className="h-10 w-10">
            <AvatarImage src={displayAvatar} />
            <AvatarFallback>
              {displayName
                .split(' ')
                .map((n) => n[0])
                .join('')}
            </AvatarFallback>
          </Avatar>
          {!conversation.is_group && isOnline && (
            <div className="absolute bottom-0 right-0 h-3 w-3 bg-green-500 rounded-full border-2 border-background" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-semibold truncate">{displayName}</p>
          {!conversation.is_group && (
            <p className="text-xs text-muted-foreground">
              {isOnline ? 'Online' : 'Offline'}
            </p>
          )}
          {conversation.is_group && (
            <p className="text-xs text-muted-foreground">
              {conversation.participants.length} members
            </p>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost">
              <MoreVertical className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {conversation.is_group ? (
              <DropdownMenuItem onClick={onViewGroupInfo}>
                <Users className="h-4 w-4 mr-2" />
                Group Info
              </DropdownMenuItem>
            ) : (
              otherParticipant && (
                <DropdownMenuItem onClick={() => onBlockUser?.(otherParticipant.user_id)}>
                  Block User
                </DropdownMenuItem>
              )
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Messages - scrollable area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            isOwn={message.sender_id === currentUserId}
            onAddReaction={onAddReaction}
            onRemoveReaction={onRemoveReaction}
            onDelete={onDeleteMessage}
            onEdit={onEditMessage}
            showReadReceipts={conversation.is_group}
          />
        ))}

        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
            <div className="flex gap-1">
              <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
              <div
                className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
                style={{ animationDelay: '0.1s' }}
              />
              <div
                className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
                style={{ animationDelay: '0.2s' }}
              />
            </div>
            <span>
              {typingUsers.length === 1
                ? `${typingUsers[0]} is typing...`
                : `${typingUsers.length} people are typing...`}
            </span>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="flex-shrink-0">
        <MessageInput conversationId={conversation.id} onSend={onSend} />
      </div>
    </div>
  );
};
