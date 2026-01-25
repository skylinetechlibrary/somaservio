import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useLiveSessions } from "@/hooks/useLiveSessions";
import { useAgoraLive } from "@/hooks/useAgoraLive";
import { PhoneOff, Users, Mic, MicOff, Video, VideoOff, Monitor, Youtube } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import YouTubePlayer from "@/components/live/YouTubePlayer";
import TeacherDashboard from "@/components/live/TeacherDashboard";
import ReactionOverlay from "@/components/live/ReactionOverlay";
import { useLiveClassroom } from "@/hooks/useLiveClassroom";

const HostLive = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { endLiveSession } = useLiveSessions();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const videoRef = useRef<HTMLDivElement>(null);

  const { recentReactions } = useLiveClassroom(sessionId || '', true);
  
  const {
    localVideoTrack,
    isMuted,
    isVideoOff,
    isScreenSharing,
    joined,
    joinChannel,
    leaveChannel,
    toggleMicrophone,
    toggleCamera,
    toggleScreenShare,
  } = useAgoraLive(sessionId || '', true);

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          toast({
            title: "Error",
            description: "You must be logged in",
            variant: "destructive",
          });
          navigate("/auth");
          return;
        }

        const { data, error } = await supabase
          .from("live_sessions")
          .select("*")
          .eq("id", sessionId)
          .single();

        if (error || !data) {
          toast({
            title: "Error",
            description: "Live session not found",
            variant: "destructive",
          });
          navigate("/live-now");
          return;
        }

        if (data.teacher_id !== user.id) {
          toast({
            title: "Error",
            description: "You are not the host of this session",
            variant: "destructive",
          });
          navigate("/live-now");
          return;
        }

        setSession(data);
        setLoading(false);

        // Only join Agora if using Agora platform
        if (data.streaming_platform === 'agora') {
          let channelName = data.room_name;
          if (channelName.length > 60) {
            channelName = `s${data.id.substring(0, 12)}`;
          }

          const numericUid = Math.floor(Math.random() * 100000) + 1;
          const { data: tokenData, error: tokenError } = await supabase.functions.invoke('agora-token', {
            body: {
              channelName: channelName,
              uid: numericUid,
              role: 1,
            },
          });

          if (tokenError) {
            console.error('Token error:', tokenError);
            toast({
              title: "Connection Error",
              description: "Failed to get streaming token",
              variant: "destructive",
            });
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
        console.error('Error in fetchSession:', err);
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

    // Subscribe to viewer count changes
    const channel = supabase
      .channel(`live_session_${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "live_sessions",
          filter: `id=eq.${sessionId}`,
        },
        (payload) => {
          setSession(payload.new);
        }
      )
      .subscribe();

    return () => {
      if (session?.streaming_platform === 'agora') {
        leaveChannel();
      }
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const handleEndSession = async () => {
    if (sessionId) {
      if (session?.streaming_platform === 'agora') {
        await leaveChannel();
      }
      await endLiveSession(sessionId);
      navigate("/live-now");
    }
  };

  // Play local video for Agora
  useEffect(() => {
    if (session?.streaming_platform === 'agora' && localVideoTrack && videoRef.current && joined) {
      localVideoTrack.play(videoRef.current);
    }
  }, [localVideoTrack, joined, session]);

  if (loading || !session) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  const isYouTube = session.streaming_platform === 'youtube';

  return (
    <div className="h-screen flex flex-col md:flex-row bg-background">
      {/* Main Video Area */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Header */}
        <div className="bg-card border-b p-3 flex items-center justify-between flex-shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {isYouTube && <Youtube className="h-4 w-4 text-red-500 flex-shrink-0" />}
              <h1 className="text-sm font-semibold truncate">{session.title}</h1>
            </div>
            <p className="text-xs text-muted-foreground">
              {session.class_level.replace("_", " ")} • {session.subject}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Badge variant="secondary" className="flex items-center gap-1 text-xs">
              <Users className="h-3 w-3" />
              {session.viewer_count || 0}
            </Badge>
            <Badge className="bg-red-500 text-xs">LIVE</Badge>
          </div>
        </div>

        {/* Video Container */}
        <div className="flex-1 relative bg-black min-h-0">
          {isYouTube ? (
            <div className="h-full flex flex-col">
              <YouTubePlayer videoId={session.youtube_video_id} className="flex-1" />
              <div className="p-4 bg-card border-t">
                <p className="text-sm text-muted-foreground text-center">
                  Your YouTube Live stream is being displayed to students. Manage your stream from YouTube Studio.
                </p>
              </div>
            </div>
          ) : (
            <div ref={videoRef} className="w-full h-full" />
          )}
          <ReactionOverlay reactions={recentReactions} />
        </div>

        {/* Controls */}
        <div className="bg-card border-t p-3 flex items-center justify-center gap-2 flex-shrink-0">
          {!isYouTube && (
            <>
              <Button
                onClick={toggleMicrophone}
                variant={isMuted ? "destructive" : "secondary"}
                size="sm"
              >
                {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              
              <Button
                onClick={toggleCamera}
                variant={isVideoOff ? "destructive" : "secondary"}
                size="sm"
              >
                {isVideoOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
              </Button>

              <Button
                onClick={toggleScreenShare}
                variant={isScreenSharing ? "default" : "secondary"}
                size="sm"
              >
                <Monitor className="h-4 w-4" />
              </Button>
            </>
          )}

          <Button
            onClick={handleEndSession}
            variant="destructive"
            size="sm"
            className="gap-1 ml-auto"
          >
            <PhoneOff className="h-4 w-4" />
            End
          </Button>
        </div>
      </div>

      {/* Teacher Dashboard Sidebar */}
      <div className="w-full md:w-80 h-[50vh] md:h-full border-t md:border-t-0 md:border-l">
        <TeacherDashboard sessionId={sessionId || ''} />
      </div>
    </div>
  );
};

export default HostLive;
