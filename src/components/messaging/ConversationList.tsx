import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Conversation } from '@/hooks/useMessaging';
import { usePresence } from '@/hooks/usePresence';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useState } from 'react';

interface ConversationListProps {
  conversations: Conversation[];
  currentConversation: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  currentUserId: string;
}

const ConversationItem = ({
  conversation,
  isActive,
  onClick,
  onDelete,
  currentUserId,
}: {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
  onDelete: () => void;
  currentUserId: string;
}) => {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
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

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteDialog(true);
  };

  const confirmDelete = () => {
    setShowDeleteDialog(false);
    onDelete();
  };

  return (
    <>
      <div
        className={`w-full p-3 flex items-start gap-3 hover:bg-accent/50 transition-colors group ${
          isActive ? 'bg-accent' : ''
        }`}
      >
        <button onClick={onClick} className="flex items-start gap-3 flex-1 min-w-0">
          <div className="relative flex-shrink-0">
            <Avatar className="h-11 w-11">
              <AvatarImage src={displayAvatar} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                {displayName
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {!conversation.is_group && isOnline && (
              <div className="absolute bottom-0 right-0 h-3 w-3 bg-green-500 rounded-full border-2 border-background" />
            )}
          </div>

          <div className="flex-1 min-w-0 text-left">
            <div className="flex items-center justify-between mb-0.5">
              <p className="font-semibold text-sm truncate pr-2">{displayName}</p>
              {conversation.last_message && (
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDistanceToNow(new Date(conversation.last_message.created_at), {
                    addSuffix: false,
                  })}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between">
              {conversation.last_message && (
                <p className="text-xs text-muted-foreground truncate pr-2">
                  {conversation.last_message.message_type === 'text'
                    ? conversation.last_message.content
                    : conversation.last_message.message_type === 'image'
                    ? '📷 Photo'
                    : conversation.last_message.message_type === 'voice'
                    ? '🎤 Voice message'
                    : '📎 File'}
                </p>
              )}
              
              {conversation.unread_count > 0 && (
                <Badge variant="default" className="ml-auto h-5 min-w-[20px] px-1.5 text-xs rounded-full">
                  {conversation.unread_count > 99 ? '99+' : conversation.unread_count}
                </Badge>
              )}
            </div>

            {!conversation.is_group && !isOnline && lastSeen && (
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Last seen {formatDistanceToNow(lastSeen, { addSuffix: true })}
              </p>
            )}
          </div>
        </button>

        <Button
          size="icon"
          variant="ghost"
          onClick={handleDelete}
          className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this conversation and all messages. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const ConversationList = ({
  conversations,
  currentConversation,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  currentUserId,
}: ConversationListProps) => {
  return (
    <div className="flex flex-col h-full border-r bg-background">
      <div className="p-3 border-b flex items-center justify-between bg-muted/30">
        <h2 className="text-lg font-bold">Chats</h2>
        <Button size="icon" variant="ghost" onClick={onNewChat} className="h-8 w-8">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        {conversations.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <p className="font-medium">No chats yet</p>
            <p className="text-sm mt-2">Tap the + button to start a conversation</p>
          </div>
        ) : (
          <div>
            {conversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={currentConversation === conv.id}
                onClick={() => onSelectConversation(conv.id)}
                onDelete={() => onDeleteConversation(conv.id)}
                currentUserId={currentUserId}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
};
