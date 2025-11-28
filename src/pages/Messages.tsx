import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMessaging } from '@/hooks/useMessaging';
import { useUpdatePresence } from '@/hooks/usePresence';
import { ConversationList } from '@/components/messaging/ConversationList';
import { ChatWindow } from '@/components/messaging/ChatWindow';
import { NewChatDialog } from '@/components/messaging/NewChatDialog';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import Navigation from '@/components/Navigation';
import somaLogo from "@/assets/soma-logo-new.png";
import NotificationBell from "@/components/NotificationBell";

const Messages = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const recipientId = searchParams.get('user');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [newChatOpen, setNewChatOpen] = useState(false);

  const {
    conversations,
    currentConversation,
    setCurrentConversation,
    messages,
    loading,
    sendMessage,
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
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  const selectedConversation = conversations.find((c) => c.id === currentConversation);

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* Header with notification bell */}
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={somaLogo} alt="SOMA" className="h-6 w-6 sm:h-8 sm:w-8 bg-white rounded-full border border-muted shadow-sm" />
            <h1 className="font-bold text-white drop-shadow-sm text-sm sm:text-xl">Messages</h1>
          </div>
          <NotificationBell />
        </div>
      </header>
      
      <Navigation />

      <div className="container mx-auto p-4 max-w-7xl h-[calc(100vh-8rem)]">
        <Card className="h-full overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 h-full">
            {/* Conversation List */}
            <div className={`${currentConversation ? 'hidden md:block' : ''}`}>
              <ConversationList
                conversations={conversations}
                currentConversation={currentConversation}
                onSelectConversation={setCurrentConversation}
                onNewChat={() => setNewChatOpen(true)}
                currentUserId={currentUserId}
              />
            </div>

            {/* Chat Window */}
            <div className={`md:col-span-2 ${!currentConversation ? 'hidden md:flex' : ''}`}>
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
      </div>
    </div>
  );
};

export default Messages;
