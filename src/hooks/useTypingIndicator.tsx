import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

export const useTypingIndicator = (conversationId: string | null) => {
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  useEffect(() => {
    if (!conversationId) return;

    let channel: RealtimeChannel;

    const setupTyping = async () => {
      channel = supabase
        .channel(`typing:${conversationId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'typing_indicators',
            filter: `conversation_id=eq.${conversationId}`,
          },
          async (payload) => {
            if (payload.new) {
              const data = payload.new as any;
              if (data.is_typing) {
                // Get user name
                const { data: profile } = await supabase
                  .from('profiles')
                  .select('first_name, last_name')
                  .eq('id', data.user_id)
                  .single();

                const name = profile ? `${profile.first_name} ${profile.last_name}` : 'Someone';
                setTypingUsers(prev => [...new Set([...prev, name])]);

                // Remove after 3 seconds
                setTimeout(() => {
                  setTypingUsers(prev => prev.filter(u => u !== name));
                }, 3000);
              }
            }
          }
        )
        .subscribe();
    };

    setupTyping();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [conversationId]);

  return typingUsers;
};

export const sendTypingIndicator = async (conversationId: string, isTyping: boolean) => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from('typing_indicators')
    .upsert({
      conversation_id: conversationId,
      user_id: user.id,
      is_typing: isTyping,
      updated_at: new Date().toISOString(),
    });
};
