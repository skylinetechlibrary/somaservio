import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useLiveClassroom } from "@/hooks/useLiveClassroom";
import { useAgoraLive } from "@/hooks/useAgoraLive";
import { ArrowLeft, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import YouTubePlayer from "@/components/live/YouTubePlayer";
import StudentControls from "@/components/live/StudentControls";
import StudentClassroomTabs from "@/components/live/StudentClassroomTabs";
import ReactionOverlay from "@/components/live/ReactionOverlay";

const JoinLive = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [teacher, setTeacher] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const videoRef = useRef<HTMLDivElement>(null);

  const {
    joinSession,
    leaveSession,
    recentReactions,
  } = useLiveClassroom(sessionId || '', false);

  const {
    remoteUsers,
    joined,
    joinChannel,
    leaveChannel,
  } = useAgoraLive(sessionId || '', false);

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const { data: sessionData, error: sessionError } = await supabase
          .from("live_sessions")
          .select("*")
          .eq("id", sessionId)
          .eq("is_active", true)
          .single();

        if (sessionError || !sessionData) {
          toast({
            title: "Session ended",
            description: "This live session has ended or is no longer available",
            variant: "destructive",
          });
          navigate("/live-now");
          return;
        }

        const { data: teacherData } = await supabase
          .from("profiles")
          .select("first_name, last_name, avatar_url")
          .eq("id", sessionData.teacher_id)
          .single();

        setSession(sessionData);
        setTeacher(teacherData);
        setLoading(false);

        // Join session for attendance
        await joinSession();

        // Increment viewer count
        await supabase
          .from("live_sessions")
          .update({ viewer_count: (sessionData.viewer_count || 0) + 1 })
          .eq("id", sessionId);

        // If using Agora, join the channel
        if (sessionData.streaming_platform === 'agora') {
          let channelName = sessionData.room_name;
          if (channelName.length > 60) {
            channelName = `s${sessionData.id.substring(0, 12)}`;
          }

          const numericUid = Math.floor(Math.random() * 100000) + 1;
          const { data: tokenData, error: tokenError } = await supabase.functions.invoke('agora-token', {
            body: {
              channelName: channelName,
              uid: numericUid,
              role: 2,
            },
          });

          if (tokenError) {
            console.error('Token error:', tokenError);
            return;
          }

          if (tokenData?.token) {
            await joinChannel({
              appId: tokenData.appId,
              token: tokenData.token,
              channelName: tokenData.channelName,
              uid: String(tokenData.uid),
            });
          }
        }
      } catch (err) {
        console.error('Error joining session:', err);
        toast({
          title: "Error",
          description: "Something went wrong",
          variant: "destructive",
        });
      }
    };

    if (sessionId) {
      fetchSession();
    }

    // Subscribe to session changes
    const channel = supabase
      .channel(`join_live_session_${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "live_sessions",
          filter: `id=eq.${sessionId}`,
        },
        (payload) => {
          if (!payload.new.is_active) {
            toast({
              title: "Session ended",
              description: "The teacher has ended this live session",
            });
            navigate("/live-now");
          } else {
            setSession(payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      leaveSession();
      if (session?.streaming_platform === 'agora') {
        leaveChannel();
      }
      if (sessionId) {
        supabase
          .from("live_sessions")
          .update({ viewer_count: Math.max((session?.viewer_count || 1) - 1, 0) })
          .eq("id", sessionId);
      }
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  // Play remote videos for Agora
  useEffect(() => {
    if (session?.streaming_platform === 'agora' && remoteUsers.length > 0 && videoRef.current && joined) {
      const remoteUser = remoteUsers[0];
      if (remoteUser.videoTrack) {
        remoteUser.videoTrack.play(videoRef.current);
      }
    }
  }, [remoteUsers, joined, session]);

  if (loading || !session) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  const isYouTube = session.streaming_platform === 'youtube';

  return (
    <div className="h-screen flex flex-col md:flex-row bg-background">
      {/* Main Video Area */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Header */}
        <div className="bg-card border-b p-2 flex-shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => navigate("/live-now")}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Badge className="bg-red-500 text-xs">LIVE</Badge>
            <Badge variant="secondary" className="flex items-center gap-1 text-xs">
              <Users className="h-3 w-3" />
              {session.viewer_count || 0}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={teacher?.avatar_url} />
              <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                {teacher?.first_name?.[0]}{teacher?.last_name?.[0]}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="font-semibold text-sm truncate">{session.title}</h1>
              <p className="text-xs text-muted-foreground truncate">
                {teacher?.first_name} {teacher?.last_name} • {session.class_level.replace("_", " ")} • {session.subject}
              </p>
            </div>
          </div>
        </div>

        {/* Video Container */}
        <div className="flex-1 relative bg-black min-h-0">
          {isYouTube ? (
            <YouTubePlayer videoId={session.youtube_video_id} className="h-full" />
          ) : (
            <div ref={videoRef} className="w-full h-full" />
          )}
          <ReactionOverlay reactions={recentReactions} />
        </div>

        {/* Student Controls */}
        <StudentControls sessionId={sessionId || ''} />
      </div>

      {/* Sidebar - Classroom Tabs */}
      <div className="w-full md:w-80 h-[40vh] md:h-full border-t md:border-t-0 md:border-l bg-card flex flex-col">
        <StudentClassroomTabs sessionId={sessionId || ''} />
      </div>
    </div>
  );
};

export default JoinLive;
