import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Conversation } from '@/hooks/useMessaging';
import { usePresence } from '@/hooks/usePresence';

interface ConversationListProps {
  conversations: Conversation[];
  currentConversation: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  currentUserId: string;
}

const ConversationItem = ({
  conversation,
  isActive,
  onClick,
  currentUserId,
}: {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
  currentUserId: string;
}) => {
  const otherParticipant = conversation.participants.find((p) => p.user_id !== currentUserId);
  const { isOnline, lastSeen } = usePresence(otherParticipant?.user_id || null);

  const displayName = conversation.is_group
    ? conversation.name
    : otherParticipant?.user
    ? `${otherParticipant.user.first_name} ${otherParticipant.user.last_name}`
    : 'Unknown User';

  const displayAvatar = conversation.is_group
    ? conversation.avatar_url
    : otherParticipant?.user?.avatar_url;

  return (
    <button
      onClick={onClick}
      className={`w-full p-4 flex items-start gap-3 hover:bg-muted transition-colors ${
        isActive ? 'bg-muted' : ''
      }`}
    >
      <div className="relative">
        <Avatar className="h-12 w-12">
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

      <div className="flex-1 min-w-0 text-left">
        <div className="flex items-center justify-between mb-1">
          <p className="font-semibold text-sm truncate">{displayName}</p>
          {conversation.last_message && (
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(conversation.last_message.created_at), {
                addSuffix: false,
              })}
            </span>
          )}
        </div>

        {conversation.last_message && (
          <p className="text-sm text-muted-foreground truncate">
            {conversation.last_message.message_type === 'text'
              ? conversation.last_message.content
              : `📎 ${conversation.last_message.message_type}`}
          </p>
        )}

        {!conversation.is_group && !isOnline && lastSeen && (
          <p className="text-xs text-muted-foreground">
            Last seen {formatDistanceToNow(lastSeen, { addSuffix: true })}
          </p>
        )}
      </div>

      {conversation.unread_count > 0 && (
        <Badge variant="default" className="ml-2">
          {conversation.unread_count}
        </Badge>
      )}
    </button>
  );
};

export const ConversationList = ({
  conversations,
  currentConversation,
  onSelectConversation,
  onNewChat,
  currentUserId,
}: ConversationListProps) => {
  return (
    <div className="flex flex-col h-full border-r">
      <div className="p-4 border-b flex items-center justify-between">
        <h2 className="text-xl font-bold">Messages</h2>
        <Button size="icon" variant="ghost" onClick={onNewChat}>
          <Plus className="h-5 w-5" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        {conversations.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <p>No conversations yet</p>
            <p className="text-sm mt-2">Start a new chat to begin messaging</p>
          </div>
        ) : (
          conversations.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              isActive={currentConversation === conv.id}
              onClick={() => onSelectConversation(conv.id)}
              currentUserId={currentUserId}
            />
          ))
        )}
      </ScrollArea>
    </div>
  );
};
