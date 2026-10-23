import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

export const usePresence = (userId: string | null) => {
  const [isOnline, setIsOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState<Date | null>(null);

  useEffect(() => {
    if (!userId) return;

    let channel: RealtimeChannel;

    const setupPresence = async () => {
      // Fetch initial presence
      const { data } = await supabase
        .from('user_presence')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (data) {
        setIsOnline(data.is_online || false);
        setLastSeen(data.last_seen ? new Date(data.last_seen) : null);
      } else {
        // Full presence is limited to chat partners; others only get online yes/no.
        const { data: online } = await (supabase.rpc as any)('is_user_online', { _user_id: userId });
        setIsOnline(!!online);
      }

      // Subscribe to realtime updates
      channel = supabase
        .channel(`presence:${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'user_presence',
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            if (payload.new) {
              const data = payload.new as any;
              setIsOnline(data.is_online || false);
              setLastSeen(data.last_seen ? new Date(data.last_seen) : null);
            }
          }
        )
        .subscribe();
    };

    setupPresence();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [userId]);

  return { isOnline, lastSeen };
};

export const useUpdatePresence = () => {
  useEffect(() => {
    const updatePresence = async (isOnline: boolean) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('user_presence')
        .upsert({
          user_id: user.id,
          is_online: isOnline,
          last_seen: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
    };

    // Set online when component mounts
    updatePresence(true);

    // Set offline when page unloads
    const handleUnload = () => updatePresence(false);
    window.addEventListener('beforeunload', handleUnload);

    // Update presence every 30 seconds
    const interval = setInterval(() => updatePresence(true), 30000);

    return () => {
      updatePresence(false);
      window.removeEventListener('beforeunload', handleUnload);
      clearInterval(interval);
    };
  }, []);
};
