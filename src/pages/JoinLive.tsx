import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useLiveClassroom } from "@/hooks/useLiveClassroom";
import { useAgoraLive } from "@/hooks/useAgoraLive";
import { ArrowLeft, Users, VideoOff, RefreshCw, PhoneOff } from "lucide-react";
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
  const [sessionEnded, setSessionEnded] = useState(false);
  const [youtubeError, setYoutubeError] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [ending, setEnding] = useState(false);
  const videoRef = useRef<HTMLDivElement>(null);
  const hasJoinedRef = useRef(false);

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

  // Check session status - can be called on refresh
  const checkSessionStatus = useCallback(async () => {
    if (!sessionId) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { data: sessionData, error } = await supabase
        .from("live_sessions")
        .select("*")
        .eq("id", sessionId)
        .single();

      if (error || !sessionData) {
        setSessionEnded(true);
        setLoading(false);
        return;
      }

      if (!sessionData.is_active) {
        setSessionEnded(true);
        setSession(sessionData);
        setLoading(false);
        return;
      }

      // Check if current user is the owner
      const ownerCheck = user && sessionData.teacher_id === user.id;
      setIsOwner(ownerCheck);

      // Auto-redirect owners to host page
      if (ownerCheck) {
        toast({
          title: "Redirecting to host controls",
          description: "You're the host of this session",
        });
        navigate(`/host-live/${sessionId}`, { replace: true });
        return;
      }

      // Session is active
      setSession(sessionData);
      setSessionEnded(false);

      // Fetch teacher info
      const { data: teacherData } = await supabase
        .from("profiles")
        .select("first_name, last_name, avatar_url")
        .eq("id", sessionData.teacher_id)
        .single();

      setTeacher(teacherData);
      setLoading(false);

      // Join session for attendance (only once)
      if (!hasJoinedRef.current) {
        hasJoinedRef.current = true;
        await joinSession();

        // Increment viewer count
        await supabase
          .from("live_sessions")
          .update({ viewer_count: (sessionData.viewer_count || 0) + 1 })
          .eq("id", sessionId);
      }

      // If using Agora, join the channel
      if (sessionData.streaming_platform === 'agora' && !joined) {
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

        if (!tokenError && tokenData?.token) {
          await joinChannel({
            appId: tokenData.appId,
            token: tokenData.token,
            channelName: tokenData.channelName,
            uid: String(tokenData.uid),
          });
        }
      }
    } catch (err) {
      console.error('Error checking session:', err);
      setSessionEnded(true);
      setLoading(false);
    }
  }, [sessionId, joinSession, joinChannel, joined]);

  const handleEndSession = async () => {
    if (!sessionId || !isOwner) return;
    
    setEnding(true);
    
    try {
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

  useEffect(() => {
    checkSessionStatus();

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
            setSessionEnded(true);
            setSession(payload.new);
            toast({
              title: "Session ended",
              description: "The teacher has ended this live session",
            });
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
      // Decrement viewer count on leave
      if (sessionId && hasJoinedRef.current) {
        supabase
          .from("live_sessions")
          .update({ viewer_count: Math.max((session?.viewer_count || 1) - 1, 0) })
          .eq("id", sessionId)
          .eq("is_active", true);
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

  // Session ended view
  if (sessionEnded) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <VideoOff className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">This live session has ended</h2>
            <p className="text-muted-foreground mb-6">
              The teacher has ended this live class. You can browse other live sessions or check back later.
            </p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => navigate("/live-now")}>
                Browse Live Sessions
              </Button>
              <Button variant="outline" onClick={() => checkSessionStatus()}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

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
            youtubeError ? (
              <div className="h-full flex items-center justify-center text-white">
                <div className="text-center p-4">
                  <VideoOff className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg mb-2">Video unavailable</p>
                  <p className="text-sm opacity-70 mb-4">The YouTube stream may have ended or is unavailable</p>
                  <Button variant="outline" size="sm" onClick={() => setYoutubeError(false)}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Try Again
                  </Button>
                </div>
              </div>
            ) : (
              <YouTubePlayer 
                videoId={session.youtube_video_id} 
                className="h-full" 
                onError={() => setYoutubeError(true)}
              />
            )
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
        
        {/* Emergency End Button for Owner */}
        {isOwner && (
          <div className="p-3 border-t bg-card">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  className="w-full gap-1"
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
                    This will end the live session for all viewers.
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
          </div>
        )}
      </div>
    </div>
  );
};

export default JoinLive;
