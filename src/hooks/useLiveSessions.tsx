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
  streaming_platform?: string;
  youtube_video_id?: string;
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
      // Only fetch sessions that are truly active (is_active=true AND ended_at IS NULL)
      const { data: sessionsData, error: sessionsError } = await supabase
        .from("live_sessions")
        .select("*")
        .eq("is_active", true)
        .is("ended_at", null)
        .order("started_at", { ascending: false });

      if (sessionsError) throw sessionsError;

      const teacherIds = [...new Set(sessionsData?.map(s => s.teacher_id) || [])];
      
      if (teacherIds.length === 0) {
        setLiveSessions([]);
        return;
      }

      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url")
        .in("id", teacherIds);

      const profilesMap = new Map(profilesData?.map(p => [p.id, p]));
      
      const sessionsWithTeachers = sessionsData?.map(session => ({
        ...session,
        streaming_platform: session.streaming_platform || 'agora',
        youtube_video_id: session.youtube_video_id,
        teacher: profilesMap.get(session.teacher_id)
          ? {
              first_name: profilesMap.get(session.teacher_id)!.first_name,
              last_name: profilesMap.get(session.teacher_id)!.last_name,
              avatar_url: profilesMap.get(session.teacher_id)!.avatar_url || undefined,
            }
          : undefined,
      })) || [];

      setLiveSessions(sessionsWithTeachers);
    } catch (error) {
      console.error("Error fetching live sessions:", error);
    }
  };

  const fetchScheduledSessions = async () => {
    try {
      const { data: sessionsData, error: sessionsError } = await supabase
        .from("scheduled_sessions")
        .select("*")
        .eq("is_cancelled", false)
        .eq("is_started", false)
        .gte("scheduled_for", new Date().toISOString())
        .order("scheduled_for", { ascending: true })
        .limit(10);

      if (sessionsError) throw sessionsError;

      const teacherIds = [...new Set(sessionsData?.map(s => s.teacher_id) || [])];
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url")
        .in("id", teacherIds);

      const profilesMap = new Map(profilesData?.map(p => [p.id, p]));
      
      const sessionsWithTeachers = sessionsData?.map(session => ({
        ...session,
        teacher: profilesMap.get(session.teacher_id)
          ? {
              first_name: profilesMap.get(session.teacher_id)!.first_name,
              last_name: profilesMap.get(session.teacher_id)!.last_name,
              avatar_url: profilesMap.get(session.teacher_id)!.avatar_url || undefined,
            }
          : undefined,
      })) || [];

      setScheduledSessions(sessionsWithTeachers);
    } catch (error) {
      console.error("Error fetching scheduled sessions:", error);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchLiveSessions(), fetchScheduledSessions()]);
      setLoading(false);
    };

    loadData();

    // Subscribe to live sessions changes for instant updates
    const channel = supabase
      .channel("live_sessions_changes")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "live_sessions",
      }, () => {
        fetchLiveSessions();
      })
      .subscribe();

    // Reduced polling interval since we have realtime
    const interval = setInterval(fetchLiveSessions, 15000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, []);

  return {
    liveSessions,
    scheduledSessions,
    loading,
    refetch: () => {
      fetchLiveSessions();
      fetchScheduledSessions();
    },
  };
};
