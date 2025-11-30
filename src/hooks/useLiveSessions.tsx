import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface LiveSession {
  id: string;
  teacher_id: string;
  class_level: string;
  subject: string;
  title: string;
  room_name: string;
  viewer_count: number;
  started_at: string;
  teacher?: {
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

export interface ScheduledSession {
  id: string;
  teacher_id: string;
  class_level: string;
  subject: string;
  title: string;
  description?: string;
  scheduled_for: string;
  duration_minutes: number;
  teacher?: {
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

export const useLiveSessions = () => {
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [scheduledSessions, setScheduledSessions] = useState<ScheduledSession[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchLiveSessions = async () => {
    try {
      const { data, error } = await supabase
        .from("live_sessions")
        .select(`
          *,
          teacher:profiles!live_sessions_teacher_id_fkey(first_name, last_name, avatar_url)
        `)
        .eq("is_active", true)
        .order("started_at", { ascending: false });

      if (error) throw error;
      setLiveSessions(data || []);
    } catch (error) {
      console.error("Error fetching live sessions:", error);
      toast({
        title: "Error",
        description: "Failed to load live sessions",
        variant: "destructive",
      });
    }
  };

  const fetchScheduledSessions = async () => {
    try {
      const { data, error } = await supabase
        .from("scheduled_sessions")
        .select(`
          *,
          teacher:profiles!scheduled_sessions_teacher_id_fkey(first_name, last_name, avatar_url)
        `)
        .eq("is_cancelled", false)
        .eq("is_started", false)
        .gte("scheduled_for", new Date().toISOString())
        .order("scheduled_for", { ascending: true })
        .limit(10);

      if (error) throw error;
      setScheduledSessions(data || []);
    } catch (error) {
      console.error("Error fetching scheduled sessions:", error);
    }
  };

  const startLiveSession = async (
    classLevel: string,
    subject: string,
    title: string
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const roomName = `live_${classLevel}_${subject}_${user.id}_${Date.now()}`;

      const { data, error } = await supabase
        .from("live_sessions")
        .insert({
          teacher_id: user.id,
          class_level: classLevel,
          subject: subject,
          title: title,
          room_name: roomName,
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Live session started!",
        description: "Students can now join your class",
      });

      return data;
    } catch (error) {
      console.error("Error starting live session:", error);
      toast({
        title: "Error",
        description: "Failed to start live session",
        variant: "destructive",
      });
      return null;
    }
  };

  const endLiveSession = async (sessionId: string) => {
    try {
      const { error } = await supabase
        .from("live_sessions")
        .update({ is_active: false, ended_at: new Date().toISOString() })
        .eq("id", sessionId);

      if (error) throw error;

      toast({
        title: "Live session ended",
        description: "Your class has been ended successfully",
      });
    } catch (error) {
      console.error("Error ending live session:", error);
      toast({
        title: "Error",
        description: "Failed to end live session",
        variant: "destructive",
      });
    }
  };

  const incrementViewerCount = async (sessionId: string) => {
    try {
      const { error } = await supabase.rpc("increment_viewer_count", {
        session_id: sessionId,
      });

      if (error) throw error;
    } catch (error) {
      console.error("Error incrementing viewer count:", error);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchLiveSessions(), fetchScheduledSessions()]);
      setLoading(false);
    };

    loadData();

    // Subscribe to live sessions changes
    const channel = supabase
      .channel("live_sessions_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "live_sessions",
        },
        () => {
          fetchLiveSessions();
        }
      )
      .subscribe();

    // Auto-refresh every 7 seconds
    const interval = setInterval(fetchLiveSessions, 7000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, []);

  return {
    liveSessions,
    scheduledSessions,
    loading,
    startLiveSession,
    endLiveSession,
    incrementViewerCount,
    refetch: () => {
      fetchLiveSessions();
      fetchScheduledSessions();
    },
  };
};
