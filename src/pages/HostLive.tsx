import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAgoraLive } from "@/hooks/useAgoraLive";
import { PhoneOff, Users, Mic, MicOff, Video, VideoOff, Monitor, Youtube, Loader2, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import YouTubePlayer from "@/components/live/YouTubePlayer";
import TeacherDashboard from "@/components/live/TeacherDashboard";
import ReactionOverlay from "@/components/live/ReactionOverlay";
import { useLiveClassroom } from "@/hooks/useLiveClassroom";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const HostLive = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [ending, setEnding] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [youtubeError, setYoutubeError] = useState(false);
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

  // Check session status
  const checkSessionStatus = useCallback(async () => {
    if (!sessionId) return;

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

      // Check if session is ended
      if (!data.is_active) {
        setSessionEnded(true);
        setSession(data);
        setLoading(false);
        return;
      }

      // Check if user is the owner
      const ownerCheck = data.teacher_id === user.id;
      setIsOwner(ownerCheck);

      if (!ownerCheck) {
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
      if (data.streaming_platform === 'agora' && !joined) {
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
  }, [sessionId, navigate, toast, joinChannel, joined]);

  useEffect(() => {
    checkSessionStatus();

    // Subscribe to session changes
    const channel = supabase
      .channel(`host_live_session_${sessionId}`)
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
            setSessionEnded(true);
          }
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
    if (!sessionId || !isOwner) return;
    
    setEnding(true);
    
    try {
      if (session?.streaming_platform === 'agora') {
        await leaveChannel();
      }
      
      const { error } = await supabase
        .from("live_sessions")
        .update({ 
          is_active: false, 
          ended_at: new Date().toISOString() 
        })
        .eq("id", sessionId);

      if (error) throw error;

      toast({
        title: "Live session ended",
        description: "Your class has been ended successfully",
      });
      
      navigate("/live-now");
    } catch (error) {
      console.error("Error ending live session:", error);
      toast({
        title: "Error",
        description: "Failed to end live session",
        variant: "destructive",
      });
      setEnding(false);
    }
  };

  // Play local video for Agora
  useEffect(() => {
    if (session?.streaming_platform === 'agora' && localVideoTrack && videoRef.current && joined) {
      localVideoTrack.play(videoRef.current);
    }
  }, [localVideoTrack, joined, session]);

  // Session ended view for host
  if (sessionEnded) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <VideoOff className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">Live session ended</h2>
            <p className="text-muted-foreground mb-6">
              This live session has been ended.
            </p>
            <Button onClick={() => navigate("/live-now")}>
              Back to Live Sessions
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading || !session) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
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
            youtubeError ? (
              <div className="h-full flex flex-col items-center justify-center text-white p-4">
                <AlertTriangle className="h-12 w-12 mb-4 text-yellow-500" />
                <p className="text-lg mb-2">YouTube stream issue</p>
                <p className="text-sm opacity-70 mb-4 text-center">
                  The stream may have ended or there's a connection issue
                </p>
                <Button variant="outline" size="sm" onClick={() => setYoutubeError(false)}>
                  Try Again
                </Button>
              </div>
            ) : (
              <div className="h-full flex flex-col">
                <YouTubePlayer 
                  videoId={session.youtube_video_id} 
                  className="flex-1"
                  onError={() => setYoutubeError(true)}
                />
                <div className="p-4 bg-card border-t">
                  <p className="text-sm text-muted-foreground text-center">
                    Your YouTube Live stream is being displayed to students. Manage your stream from YouTube Studio.
                  </p>
                </div>
              </div>
            )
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

          {isOwner && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  className="gap-1 ml-auto"
                  disabled={ending}
                >
                  <PhoneOff className="h-4 w-4" />
                  {ending ? "Ending..." : "End Live"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>End Live Session?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will end the live session for all viewers. They will see a message that the session has ended.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleEndSession} className="bg-destructive text-destructive-foreground">
                    End Session
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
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
