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
      const { data: sessionsData, error: sessionsError } = await supabase
        .from("live_sessions")
        .select("*")
        .eq("is_active", true)
        .is("ended_at", null)
        .order("started_at", { ascending: false });

      if (sessionsError) throw sessionsError;

      // Fetch teacher profiles separately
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
      
      const sessionsWithTeachers = sessionsData?.map(session => {
        const teacher = profilesMap.get(session.teacher_id);
        return {
          ...session,
          streaming_platform: session.streaming_platform || 'agora',
          youtube_video_id: session.youtube_video_id,
          teacher: teacher ? {
            first_name: teacher.first_name,
            last_name: teacher.last_name,
            avatar_url: teacher.avatar_url || undefined,
          } : undefined,
        };
      }) || [];

      setLiveSessions(sessionsWithTeachers);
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
      const { data: sessionsData, error: sessionsError } = await supabase
        .from("scheduled_sessions")
        .select("*")
        .eq("is_cancelled", false)
        .eq("is_started", false)
        .gte("scheduled_for", new Date().toISOString())
        .order("scheduled_for", { ascending: true })
        .limit(10);

      if (sessionsError) throw sessionsError;

      // Fetch teacher profiles separately
      const teacherIds = [...new Set(sessionsData?.map(s => s.teacher_id) || [])];
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url")
        .in("id", teacherIds);

      const profilesMap = new Map(profilesData?.map(p => [p.id, p]));
      
      const sessionsWithTeachers = sessionsData?.map(session => {
        const teacher = profilesMap.get(session.teacher_id);
        return {
          ...session,
          teacher: teacher ? {
            first_name: teacher.first_name,
            last_name: teacher.last_name,
            avatar_url: teacher.avatar_url || undefined,
          } : undefined,
        };
      }) || [];

      setScheduledSessions(sessionsWithTeachers);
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

      // Ensure user has a profile (required by foreign key constraint)
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .single();

      if (!existingProfile) {
        // Create profile from user metadata
        const { error: profileError } = await supabase
          .from("profiles")
          .insert({
            id: user.id,
            first_name: user.user_metadata?.first_name || "User",
            last_name: user.user_metadata?.last_name || "",
            email: user.email,
          });

        if (profileError) {
          console.error("Error creating profile:", profileError);
          throw new Error("Could not create user profile");
        }
      }

      // Agora channel name must be <= 64 bytes - use short hash
      const shortId = user.id.substring(0, 8);
      const timestamp = Date.now().toString(36); // Base36 for shorter string
      const roomName = `s${shortId}${timestamp}`; // Max ~20 chars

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
      // Direct update instead of RPC
      const { data: session } = await supabase
        .from("live_sessions")
        .select("viewer_count")
        .eq("id", sessionId)
        .single();

      if (session) {
        await supabase
          .from("live_sessions")
          .update({ viewer_count: (session.viewer_count || 0) + 1 })
          .eq("id", sessionId);
      }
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
