import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useUnreadMessagesCount = (enabled = true) => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setUnreadCount(0);
      return;
    }

    const fetchUnreadCount = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Get all conversations where user is a participant
        const { data: participations } = await supabase
          .from('conversation_participants')
          .select('conversation_id, last_read_at')
          .eq('user_id', user.id);

        if (!participations || participations.length === 0) {
          setUnreadCount(0);
          return;
        }

        // Count unread messages across all conversations
        let totalUnread = 0;
        await Promise.all(
          participations.map(async (participation) => {
            const lastReadAt = participation.last_read_at || new Date(0).toISOString();
            
            const { count } = await supabase
              .from('messages')
              .select('*', { count: 'exact', head: true })
              .eq('conversation_id', participation.conversation_id)
              .gt('created_at', lastReadAt)
              .neq('sender_id', user.id); // Don't count own messages

            totalUnread += count || 0;
          })
        );

        setUnreadCount(totalUnread);
      } catch (error) {
        console.error('Error fetching unread count:', error);
      }
    };

    fetchUnreadCount();

    // Subscribe to new messages
    const channel = supabase
      .channel('unread-messages')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => {
          fetchUnreadCount();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'conversation_participants' },
        () => {
          fetchUnreadCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled]);

  return unreadCount;
};
