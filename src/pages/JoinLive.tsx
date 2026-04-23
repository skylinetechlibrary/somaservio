import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useLiveClassroom } from "@/hooks/useLiveClassroom";
import { useAgoraLive } from "@/hooks/useAgoraLive";
import { ArrowLeft, Users, VideoOff, RefreshCw } from "lucide-react";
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

      // Check ended_at OR is_active for definitive ended state
      if (!sessionData.is_active || sessionData.ended_at) {
        setSessionEnded(true);
        setSession(sessionData);
        setLoading(false);
        return;
      }

      // Auto-redirect owners to host page
      if (user && sessionData.teacher_id === user.id) {
        toast({ title: "Redirecting to host controls", description: "You're the host of this session" });
        navigate(`/host-live/${sessionId}`, { replace: true });
        return;
      }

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

        // Use RPC for atomic increment
        await supabase.rpc('increment_viewer_count', { session_id: sessionId });
      }

      // If using Agora, join the channel
      if (sessionData.streaming_platform === 'agora' && !joined) {
        let channelName = sessionData.room_name;
        if (channelName.length > 60) {
          channelName = `s${sessionData.id.substring(0, 12)}`;
        }

        const numericUid = Math.floor(Math.random() * 100000) + 1;
        const { data: tokenData, error: tokenError } = await supabase.functions.invoke('agora-token', {
          body: { channelName, uid: numericUid, role: 2 },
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

  useEffect(() => {
    checkSessionStatus();

    // Subscribe to session changes for instant end detection
    const channel = supabase
      .channel(`join_live_session_${sessionId}`)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "live_sessions",
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        const updated = payload.new as any;
        if (!updated.is_active || updated.ended_at) {
          setSessionEnded(true);
          setSession(updated);
          // Auto-disconnect from Agora
          if (updated.streaming_platform === 'agora') {
            leaveChannel();
          }
          toast({
            title: "Session ended",
            description: "The teacher has ended this live session",
          });
        } else {
          setSession(updated);
        }
      })
      .subscribe();

    return () => {
      leaveSession();
      leaveChannel();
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
              <Button onClick={() => navigate("/live-now")}>Browse Live Sessions</Button>
              <Button variant="outline" onClick={() => {
                setSessionEnded(false);
                setLoading(true);
                hasJoinedRef.current = false;
                checkSessionStatus();
              }}>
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
    return (
      <div className="min-h-screen bg-background p-4 space-y-3">
        <div className="h-10 w-1/2 rounded bg-muted animate-pulse" />
        <div className="h-64 w-full rounded-md bg-muted animate-pulse" />
        <div className="h-20 w-full rounded-md bg-muted animate-pulse" />
      </div>
    );
  }

  const isYouTube = session.streaming_platform === 'youtube';

  return (
    <div className="h-screen flex flex-col md:flex-row bg-background">
      <div className="flex-1 flex flex-col min-h-0">
        {/* Header */}
        <div className="bg-card border-b p-2 flex-shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("/live-now")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Badge className="bg-red-500 text-xs animate-pulse">LIVE</Badge>
            <Badge variant="secondary" className="flex items-center gap-1 text-xs">
              <Users className="h-3 w-3" />
              {session.viewer_count || 0}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            {/* Teacher avatar with live ring */}
            <div className="relative">
              <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-red-500 via-pink-500 to-red-500 animate-pulse opacity-75" />
              <Avatar className="h-8 w-8 relative">
                <AvatarImage src={teacher?.avatar_url} />
                <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                  {teacher?.first_name?.[0]}{teacher?.last_name?.[0]}
                </AvatarFallback>
              </Avatar>
            </div>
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
                  <p className="text-sm opacity-70 mb-4">The YouTube stream may have ended</p>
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

        <StudentControls sessionId={sessionId || ''} />
      </div>

      {/* Sidebar */}
      <div className="w-full md:w-80 h-[40vh] md:h-full border-t md:border-t-0 md:border-l bg-card flex flex-col">
        <StudentClassroomTabs sessionId={sessionId || ''} />
      </div>
    </div>
  );
};

export default JoinLive;
