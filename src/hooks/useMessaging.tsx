import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';
import { encryptMessage, decryptMessage } from '@/lib/encryption';
import { toast } from 'sonner';

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  encrypted_content?: string;
  is_encrypted: boolean;
  message_type: 'text' | 'image' | 'voice' | 'file';
  media_url?: string;
  file_name?: string;
  file_size?: number;
  voice_duration?: number;
  created_at: string;
  deleted_for_everyone: boolean;
  deleted_by?: string[];
  sender?: {
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
  reactions?: Array<{
    id: string;
    user_id: string;
    reaction: string;
    user?: {
      first_name: string;
      last_name: string;
      avatar_url?: string;
    };
  }>;
  read_by?: Array<{
    user_id: string;
    read_at: string;
  }>;
}

export interface Conversation {
  id: string;
  name?: string;
  is_group: boolean;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
  participants: Array<{
    id: string;
    user_id: string;
    is_admin: boolean;
    is_muted: boolean;
    user?: {
      first_name: string;
      last_name: string;
      avatar_url?: string;
      email?: string;
    };
  }>;
  last_message?: Message;
  unread_count?: number;
}

export const useMessaging = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch conversations
  const fetchConversations = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: convos, error } = await supabase
        .from('conversations')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      // Fetch last message and unread count for each conversation
      const conversationsWithDetails = await Promise.all(
        (convos || []).map(async (convo) => {
          // Get participants
          const { data: participants } = await supabase
            .from('conversation_participants')
            .select('*')
            .eq('conversation_id', convo.id);

          // Fetch profiles for each participant
          const participantsWithProfiles = await Promise.all(
            (participants || []).map(async (p) => {
              const { data: profile, error } = await supabase
                .from('profiles')
                .select('first_name, last_name, avatar_url, email')
                .eq('id', p.user_id)
                .single();
              
              if (error) {
                console.error('Error fetching profile for user:', p.user_id, error);
              }
              
              console.log('Fetched profile for user:', p.user_id, profile);
              
              return {
                id: p.id,
                user_id: p.user_id,
                is_admin: p.is_admin || false,
                is_muted: p.is_muted || false,
                user: profile || undefined,
              };
            })
          );

          // Get last message
          const { data: lastMsgData } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', convo.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          let lastMsg = null;
          if (lastMsgData) {
            const { data: sender } = await supabase
              .from('profiles')
              .select('first_name, last_name, avatar_url')
              .eq('id', lastMsgData.sender_id)
              .single();
            
            lastMsg = {
              ...lastMsgData,
              sender: sender || undefined,
            };
          }

          // Get unread count
          const { data: participantData } = await supabase
            .from('conversation_participants')
            .select('last_read_at')
            .eq('conversation_id', convo.id)
            .eq('user_id', user.id)
            .maybeSingle();

          const { count } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('conversation_id', convo.id)
            .gt('created_at', participantData?.last_read_at || new Date(0).toISOString());

          // Decrypt last message if needed
          let lastMessage = lastMsg;
          if (lastMsg && lastMsg.is_encrypted && lastMsg.encrypted_content) {
            const decrypted = await decryptMessage(lastMsg.encrypted_content);
            lastMessage = { ...lastMsg, content: decrypted };
          }

          return {
            ...convo,
            participants: participantsWithProfiles,
            last_message: lastMessage as any,
            unread_count: count || 0,
          };
        })
      );

      setConversations(conversationsWithDetails);
      console.log('Loaded conversations:', conversationsWithDetails.map(c => ({
        id: c.id,
        participants: c.participants.map(p => ({
          user_id: p.user_id,
          name: p.user ? `${p.user.first_name} ${p.user.last_name}` : 'NO USER DATA'
        }))
      })));
    } catch (error) {
      console.error('Error fetching conversations:', error);
      toast.error('Failed to load conversations');
    }
  };

  // Fetch messages for a conversation
  const fetchMessages = async (conversationId: string) => {
    try {
      setLoading(true);
      const { data: messagesData, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Fetch related data and decrypt messages
      const messagesWithDetails = await Promise.all(
        (messagesData || []).map(async (msg) => {
          // Get sender profile
          const { data: sender } = await supabase
            .from('profiles')
            .select('first_name, last_name, avatar_url')
            .eq('id', msg.sender_id)
            .single();

          // Get reactions
          const { data: reactions } = await supabase
            .from('message_reactions')
            .select('*')
            .eq('message_id', msg.id);

          const reactionsWithUsers = await Promise.all(
            (reactions || []).map(async (r) => {
              const { data: user } = await supabase
                .from('profiles')
                .select('first_name, last_name, avatar_url')
                .eq('id', r.user_id)
                .single();
              return { ...r, user: user || undefined };
            })
          );

          // Get read receipts
          const { data: readBy } = await supabase
            .from('message_read_receipts')
            .select('user_id, read_at')
            .eq('message_id', msg.id);

          // Decrypt if needed
          let content = msg.content;
          if (msg.is_encrypted && msg.encrypted_content) {
            content = await decryptMessage(msg.encrypted_content);
          }

          return {
            ...msg,
            content,
            sender: sender || undefined,
            reactions: reactionsWithUsers,
            read_by: readBy || [],
          } as Message;
        })
      );

      setMessages(messagesWithDetails);

      // Mark as read
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await Promise.all(
          messagesWithDetails.map((msg) =>
            supabase.from('message_read_receipts').upsert({
              message_id: msg.id,
              user_id: user.id,
              read_at: new Date().toISOString(),
            })
          )
        );

        // Update last_read_at
        await supabase
          .from('conversation_participants')
          .update({ last_read_at: new Date().toISOString() })
          .eq('conversation_id', conversationId)
          .eq('user_id', user.id);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
      toast.error('Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  // Send message
  const sendMessage = async (
    conversationId: string,
    content: string,
    type: 'text' | 'image' | 'voice' | 'file' = 'text',
    mediaUrl?: string,
    fileName?: string,
    fileSize?: number,
    voiceDuration?: number
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get receiver_id (for 1-to-1 chats)
      const { data: participants } = await supabase
        .from('conversation_participants')
        .select('user_id')
        .eq('conversation_id', conversationId);

      // For 1-to-1 chats, use the other participant. For groups, use sender as fallback
      const receiverId = participants?.find((p) => p.user_id !== user.id)?.user_id || user.id;

      // Encrypt message
      const encrypted = await encryptMessage(content);

      const { error } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        receiver_id: receiverId,
        content: type === 'text' ? content : '',
        encrypted_content: encrypted,
        is_encrypted: true,
        message_type: type,
        media_url: mediaUrl,
        file_name: fileName,
        file_size: fileSize,
        voice_duration: voiceDuration,
      });

      if (error) throw error;

      await fetchMessages(conversationId);
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message');
    }
  };

  // Add reaction
  const addReaction = async (messageId: string, reaction: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('message_reactions').upsert({
        message_id: messageId,
        user_id: user.id,
        reaction,
      });

      if (error) throw error;

      if (currentConversation) {
        await fetchMessages(currentConversation);
      }
    } catch (error) {
      console.error('Error adding reaction:', error);
    }
  };

  // Remove reaction
  const removeReaction = async (messageId: string, reaction: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('message_reactions')
        .delete()
        .eq('message_id', messageId)
        .eq('user_id', user.id)
        .eq('reaction', reaction);

      if (error) throw error;

      if (currentConversation) {
        await fetchMessages(currentConversation);
      }
    } catch (error) {
      console.error('Error removing reaction:', error);
    }
  };

  // Delete message
  const deleteMessage = async (messageId: string, forEveryone: boolean = false) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (forEveryone) {
        await supabase
          .from('messages')
          .update({ deleted_for_everyone: true })
          .eq('id', messageId)
          .eq('sender_id', user.id);
      } else {
        const { data: msg } = await supabase
          .from('messages')
          .select('deleted_by')
          .eq('id', messageId)
          .single();

        const deletedBy = [...(msg?.deleted_by || []), user.id];
        await supabase
          .from('messages')
          .update({ deleted_by: deletedBy })
          .eq('id', messageId);
      }

      if (currentConversation) {
        await fetchMessages(currentConversation);
      }
    } catch (error) {
      console.error('Error deleting message:', error);
      toast.error('Failed to delete message');
    }
  };

  // Block user
  const blockUser = async (userId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('blocked_users').insert({
        blocker_id: user.id,
        blocked_id: userId,
      });

      if (error) throw error;
      toast.success('User blocked');
      await fetchConversations();
    } catch (error) {
      console.error('Error blocking user:', error);
      toast.error('Failed to block user');
    }
  };

  // Unblock user
  const unblockUser = async (userId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('blocked_users')
        .delete()
        .eq('blocker_id', user.id)
        .eq('blocked_id', userId);

      if (error) throw error;
      toast.success('User unblocked');
    } catch (error) {
      console.error('Error unblocking user:', error);
      toast.error('Failed to unblock user');
    }
  };

  // Check if user is blocked
  const isBlocked = async (userId: string): Promise<boolean> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data } = await supabase
        .from('blocked_users')
        .select('*')
        .or(`blocker_id.eq.${user.id},blocker_id.eq.${userId}`)
        .or(`blocked_id.eq.${user.id},blocked_id.eq.${userId}`)
        .limit(1)
        .single();

      return !!data;
    } catch {
      return false;
    }
  };

  // Realtime subscriptions
  useEffect(() => {
    const channel = supabase
      .channel('messaging')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => {
          if (currentConversation) {
            fetchMessages(currentConversation);
          }
          fetchConversations();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => {
          fetchConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentConversation]);

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (currentConversation) {
      fetchMessages(currentConversation);
    }
  }, [currentConversation]);

  return {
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
    unblockUser,
    isBlocked,
    refreshConversations: fetchConversations,
  };
};
