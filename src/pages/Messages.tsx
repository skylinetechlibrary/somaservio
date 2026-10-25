import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMessaging } from '@/hooks/useMessaging';
import { useUpdatePresence } from '@/hooks/usePresence';
import { ConversationList } from '@/components/messaging/ConversationList';
import { ChatWindow } from '@/components/messaging/ChatWindow';
import { NewChatDialog } from '@/components/messaging/NewChatDialog';
import { BroadcastDialog } from '@/components/messaging/BroadcastDialog';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Navigation from '@/components/Navigation';
import somaLogo from "@/assets/soma-logo-new.png";
import NotificationBell from "@/components/NotificationBell";
import { Users } from 'lucide-react';

const Messages = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const recipientId = searchParams.get('user');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);

  const {
    conversations,
    currentConversation,
    setCurrentConversation,
    messages,
    loading,
    sendMessage,
    sendBroadcastMessage,
    editMessage,
    deleteConversation,
    addReaction,
    removeReaction,
    deleteMessage,
    blockUser,
  } = useMessaging();

  // Update user presence
  useUpdatePresence();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/auth');
        return;
      }
      setCurrentUserId(user.id);

      // If coming from a user profile, start conversation with that user
      if (recipientId && user.id) {
        const { data: conversationId, error } = await supabase.rpc(
          'get_or_create_conversation',
          { other_user_id: recipientId }
        );
        if (!error && conversationId) {
          setCurrentConversation(conversationId);
        }
      }
    };
    checkUser();
  }, [navigate, recipientId]);

  if (!currentUserId) {
    return (
      <div className="min-h-screen bg-background p-4 space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-card border border-border animate-pulse">
            <div className="h-10 w-10 rounded-full bg-muted" />
            <div className="flex-1 space-y-2"><div className="h-3 w-1/2 rounded bg-muted" /><div className="h-2 w-3/4 rounded bg-muted" /></div>
          </div>
        ))}
      </div>
    );
  }

  const selectedConversation = conversations.find((c) => c.id === currentConversation);

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* Header with notification bell and broadcast button */}
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShellSidebarToggle />
            <img src={somaLogo} alt="SOMA" className="h-6 w-6 sm:h-8 sm:w-8 bg-white rounded-full border border-muted shadow-sm" />
            <h1 className="font-bold text-white drop-shadow-sm text-sm sm:text-xl">Messages</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setBroadcastOpen(true)}
              className="text-white hover:bg-white/20"
            >
              <Users className="h-4 w-4 mr-1" />
              <span className="hidden sm:inline">Broadcast</span>
            </Button>
            <NotificationBell className="lg:hidden" />
            <ShellHeaderActions />
          </div>
        </div>
      </header>
      
      <Navigation />

      <div className="container mx-auto p-2 sm:p-4 max-w-7xl h-[calc(100vh-7rem)] min-h-0">
        <Card className="h-full overflow-hidden flex flex-col">
          <div className="grid grid-cols-1 md:grid-cols-3 flex-1 min-h-0 overflow-hidden">
            {/* Conversation List */}
            <div className={`min-h-0 h-full overflow-hidden ${currentConversation ? 'hidden md:block' : ''}`}>
              <ConversationList
                conversations={conversations}
                currentConversation={currentConversation}
                onSelectConversation={setCurrentConversation}
                onNewChat={() => setNewChatOpen(true)}
                onDeleteConversation={deleteConversation}
                currentUserId={currentUserId}
              />
            </div>

            {/* Chat Window */}
            <div className={`md:col-span-2 min-h-0 h-full overflow-hidden ${!currentConversation ? 'hidden md:flex' : 'flex'}`}>
              {selectedConversation ? (
                <ChatWindow
                  conversation={selectedConversation}
                  messages={messages}
                  currentUserId={currentUserId}
                  onBack={() => setCurrentConversation(null)}
                  onSend={async (content, type, mediaUrl, fileName, fileSize, voiceDuration) => {
                    await sendMessage(
                      currentConversation,
                      content,
                      type,
                      mediaUrl,
                      fileName,
                      fileSize,
                      voiceDuration
                    );
                  }}
                  onAddReaction={addReaction}
                  onRemoveReaction={removeReaction}
                  onDeleteMessage={deleteMessage}
                  onEditMessage={editMessage}
                  onBlockUser={async (userId) => {
                    await blockUser(userId);
                    setCurrentConversation(null);
                  }}
                />
              ) : (
                <div className="flex items-center justify-center h-full w-full text-center p-8">
                  <div>
                    <h2 className="text-2xl font-bold mb-2">Select a conversation</h2>
                    <p className="text-muted-foreground">
                      Choose a chat from the list to start messaging
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* New Chat Dialog */}
        <NewChatDialog
          open={newChatOpen}
          onOpenChange={setNewChatOpen}
          onChatCreated={(conversationId) => {
            setCurrentConversation(conversationId);
          }}
        />

        {/* Broadcast Dialog */}
        <BroadcastDialog
          open={broadcastOpen}
          onOpenChange={setBroadcastOpen}
          onSend={sendBroadcastMessage}
        />
      </div>
    </div>
  );
};

export default Messages;
