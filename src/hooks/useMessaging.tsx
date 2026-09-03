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
  message_type: 'text' | 'image' | 'voice' | 'file' | 'share';
  media_url?: string;
  file_name?: string;
  file_size?: number;
  voice_duration?: number;
  created_at: string;
  edited_at?: string;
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
  const [profileCache, setProfileCache] = useState<Record<string, any>>({});

  // Cache profiles to avoid repeated queries
  const getProfile = async (userId: string) => {
    if (profileCache[userId]) return profileCache[userId];
    
    const { data: profile } = await supabase
      .from('profiles')
      .select('first_name, last_name, avatar_url, email')
      .eq('id', userId)
      .single();
    
    if (profile) {
      setProfileCache(prev => ({ ...prev, [userId]: profile }));
    }
    return profile;
  };

  // Fetch conversations with HIGHLY OPTIMIZED batch queries
  const fetchConversations = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Single optimized query to get ALL data at once
      const { data: myParticipations } = await supabase
        .from('conversation_participants')
        .select(`
          conversation_id,
          conversations (
            id,
            is_group,
            name,
            avatar_url,
            created_by,
            updated_at,
            created_at
          )
        `)
        .eq('user_id', user.id);

      if (!myParticipations || myParticipations.length === 0) {
        setConversations([]);
        return;
      }

      // Extract unique conversation IDs
      const conversationIds = [...new Set(myParticipations.map(p => p.conversation_id))];

      // Batch fetch ALL participants for ALL conversations in ONE query
      const { data: allParticipants } = await supabase
        .from('conversation_participants')
        .select('conversation_id, user_id, is_admin, is_muted, id')
        .in('conversation_id', conversationIds);

      // Batch fetch ALL profiles in ONE query
      const userIds = [...new Set(allParticipants?.map(p => p.user_id) || [])];
      const { data: allProfiles } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, avatar_url, email')
        .in('id', userIds);

      // Create profile lookup map
      const profileMap = new Map(allProfiles?.map(p => [p.id, p]) || []);

      // Batch fetch last messages for ALL conversations in ONE query
      const { data: allLastMessages } = await supabase
        .from('messages')
        .select('*')
        .in('conversation_id', conversationIds)
        .order('created_at', { ascending: false });

      // Group messages by conversation and get the first (latest) one
      const lastMessageMap = new Map<string, any>();
      allLastMessages?.forEach(msg => {
        if (!lastMessageMap.has(msg.conversation_id)) {
          lastMessageMap.set(msg.conversation_id, msg);
        }
      });

      // Batch fetch unread counts for ALL conversations in ONE query
      const { data: unreadMessages } = await supabase
        .from('messages')
        .select('conversation_id, id')
        .in('conversation_id', conversationIds)
        .eq('receiver_id', user.id)
        .is('is_read', false);

      // Count unread messages per conversation
      const unreadCountMap = new Map<string, number>();
      unreadMessages?.forEach(msg => {
        unreadCountMap.set(
          msg.conversation_id,
          (unreadCountMap.get(msg.conversation_id) || 0) + 1
        );
      });

      // Assemble conversations with all data (with proper async handling)
      const conversationsWithDetails = await Promise.all(
        myParticipations.map(async (participation) => {
          const convo = participation.conversations;
          if (!convo) return null;

          // Get participants for this conversation
          const participants = allParticipants
            ?.filter(p => p.conversation_id === convo.id)
            .map(p => ({
              id: p.id,
              user_id: p.user_id,
              is_admin: p.is_admin || false,
              is_muted: p.is_muted || false,
              user: profileMap.get(p.user_id),
            })) || [];

          // Skip if no participants
          if (participants.length === 0) return null;

          // Get last message for this conversation
          const lastMsg = lastMessageMap.get(convo.id);
          let lastMessage = null;
          if (lastMsg) {
            lastMessage = {
              ...lastMsg,
              sender: profileMap.get(lastMsg.sender_id),
            };
            
            // Decrypt if encrypted (with proper await)
            if (lastMsg.is_encrypted && lastMsg.encrypted_content) {
              try {
                const decrypted = await decryptMessage(lastMsg.encrypted_content);
                lastMessage.content = decrypted;
              } catch (err) {
                console.error('Decryption error:', err);
              }
            }
          }

          // Get unread count for this conversation
          const unreadCount = unreadCountMap.get(convo.id) || 0;

          return {
            id: convo.id,
            is_group: convo.is_group || false,
            name: convo.name || null,
            avatar_url: convo.avatar_url || null,
            created_by: convo.created_by || null,
            updated_at: convo.updated_at || '',
            created_at: convo.created_at || '',
            participants,
            last_message: lastMessage as any,
            unread_count: unreadCount,
          };
        })
      );

      const validConversations = conversationsWithDetails.filter(
        (conv): conv is NonNullable<typeof conv> => conv !== null
      );

      // Sort by updated_at descending (most recent first)
      validConversations.sort((a, b) => 
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );

      // Deduplicate by conversation ID
      const seenIds = new Set<string>();
      let uniqueConversations = validConversations.filter((conv) => {
        if (seenIds.has(conv.id)) return false;
        seenIds.add(conv.id);
        return true;
      });

      // Defensive dedup: collapse 1-to-1 chats that share the same participant pair.
      // Keep the most recently updated one and merge unread counts.
      const pairMap = new Map<string, typeof uniqueConversations[number]>();
      const collapsed: typeof uniqueConversations = [];
      for (const conv of uniqueConversations) {
        if (conv.is_group || conv.participants.length !== 2) {
          collapsed.push(conv);
          continue;
        }
        const key = conv.participants.map((p) => p.user_id).sort().join('|');
        const existing = pairMap.get(key);
        if (!existing) {
          pairMap.set(key, conv);
          collapsed.push(conv);
        } else {
          // Merge unread counts; keep the entry with newer last message
          existing.unread_count = (existing.unread_count || 0) + (conv.unread_count || 0);
          const existingTime = existing.last_message
            ? new Date(existing.last_message.created_at).getTime()
            : new Date(existing.updated_at).getTime();
          const convTime = conv.last_message
            ? new Date(conv.last_message.created_at).getTime()
            : new Date(conv.updated_at).getTime();
          if (convTime > existingTime) {
            existing.last_message = conv.last_message;
            existing.updated_at = conv.updated_at;
          }
        }
      }
      uniqueConversations = collapsed.filter((c, i, self) =>
        i === self.findIndex((x) => x.id === c.id)
      );

      // Sort again by last activity
      uniqueConversations.sort((a, b) => {
        const at = a.last_message ? new Date(a.last_message.created_at).getTime() : new Date(a.updated_at).getTime();
        const bt = b.last_message ? new Date(b.last_message.created_at).getTime() : new Date(b.updated_at).getTime();
        return bt - at;
      });

      setConversations(uniqueConversations);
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
          // Get sender profile from cache
          const sender = await getProfile(msg.sender_id);

          // Get reactions
          const { data: reactions } = await supabase
            .from('message_reactions')
            .select('*')
            .eq('message_id', msg.id);

          const reactionsWithUsers = await Promise.all(
            (reactions || []).map(async (r) => {
              const user = await getProfile(r.user_id);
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
          messagesWithDetails
            .filter(msg => msg.sender_id !== user.id)
            .map((msg) =>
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
        
        // Refresh conversations to update unread counts
        await fetchConversations();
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

  // Edit message
  const editMessage = async (messageId: string, newContent: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Check if message was sent within last 3 minutes
      const { data: msg } = await supabase
        .from('messages')
        .select('created_at, sender_id')
        .eq('id', messageId)
        .single();

      if (!msg || msg.sender_id !== user.id) {
        toast.error('Cannot edit this message');
        return;
      }

      const messageAge = Date.now() - new Date(msg.created_at).getTime();
      if (messageAge > 3 * 60 * 1000) {
        toast.error('Can only edit messages within 3 minutes');
        return;
      }

      const encrypted = await encryptMessage(newContent);
      
      const { error } = await supabase
        .from('messages')
        .update({
          content: newContent,
          encrypted_content: encrypted,
          edited_at: new Date().toISOString(),
        })
        .eq('id', messageId);

      if (error) throw error;

      if (currentConversation) {
        await fetchMessages(currentConversation);
      }
      toast.success('Message edited');
    } catch (error) {
      console.error('Error editing message:', error);
      toast.error('Failed to edit message');
    }
  };

  // Send message to multiple users (broadcast)
  const sendBroadcastMessage = async (
    userIds: string[],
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

      // Create or get conversation with each user
      const results = await Promise.all(
        userIds.map(async (userId) => {
          const { data: conversationId, error } = await supabase.rpc(
            'get_or_create_conversation',
            { other_user_id: userId }
          );
          
          if (error || !conversationId) {
            console.error('Error creating conversation:', error);
            return null;
          }

          // Send message to this conversation
          const encrypted = await encryptMessage(content);
          
          const { error: msgError } = await supabase.from('messages').insert({
            conversation_id: conversationId,
            sender_id: user.id,
            receiver_id: userId,
            content: type === 'text' ? content : '',
            encrypted_content: encrypted,
            is_encrypted: true,
            message_type: type,
            media_url: mediaUrl,
            file_name: fileName,
            file_size: fileSize,
            voice_duration: voiceDuration,
          });

          return msgError ? null : conversationId;
        })
      );

      const successCount = results.filter(r => r !== null).length;
      toast.success(`Message sent to ${successCount} user(s)`);
      await fetchConversations();
    } catch (error) {
      console.error('Error broadcasting message:', error);
      toast.error('Failed to send broadcast message');
    }
  };

  // Delete conversation
  const deleteConversation = async (conversationId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Delete all messages in this conversation
      await supabase
        .from('messages')
        .delete()
        .eq('conversation_id', conversationId);

      // Delete all conversation participants
      await supabase
        .from('conversation_participants')
        .delete()
        .eq('conversation_id', conversationId);

      // Delete the conversation itself
      const { error } = await supabase
        .from('conversations')
        .delete()
        .eq('id', conversationId);

      if (error) throw error;

      // Clear current conversation if it's the deleted one
      if (currentConversation === conversationId) {
        setCurrentConversation(null);
        setMessages([]);
      }

      // Refresh conversations
      await fetchConversations();
      toast.success('Conversation deleted');
    } catch (error) {
      console.error('Error deleting conversation:', error);
      toast.error('Failed to delete conversation');
    }
  };

  // Get total unread count
  const getTotalUnreadCount = () => {
    return conversations.reduce((sum, conv) => sum + (conv.unread_count || 0), 0);
  };

  return {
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
    getTotalUnreadCount,
    blockUser,
    unblockUser,
    isBlocked,
    refreshConversations: fetchConversations,
  };
};
