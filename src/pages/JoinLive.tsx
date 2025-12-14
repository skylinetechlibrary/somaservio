import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAgoraLive } from "@/hooks/useAgoraLive";
import { ArrowLeft, Users, Hand, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const JoinLive = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [teacher, setTeacher] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [hasRaisedHand, setHasRaisedHand] = useState(false);
  const videoRef = useRef<HTMLDivElement>(null);

  const {
    remoteUsers,
    chatMessages,
    raisedHands,
    joined,
    joinChannel,
    leaveChannel,
    sendChatMessage,
    raiseHand,
    lowerHand,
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

        // Increment viewer count
        await supabase
          .from("live_sessions")
          .update({ viewer_count: (sessionData.viewer_count || 0) + 1 })
          .eq("id", sessionId);

        // Ensure room_name is short enough (max 64 bytes)
        let channelName = sessionData.room_name;
        if (channelName.length > 60) {
          channelName = `s${sessionData.id.substring(0, 12)}`;
        }

        console.log('Joining channel:', channelName);

        // Get Agora token with numeric UID
        const numericUid = Math.floor(Math.random() * 100000) + 1;
        const { data: tokenData, error: tokenError } = await supabase.functions.invoke('agora-token', {
          body: {
            channelName: channelName,
            uid: numericUid,
            role: 2, // Audience role
          },
        });

        if (tokenError) {
          console.error('Token error:', tokenError);
          toast({
            title: "Connection Error",
            description: "Failed to join the live session",
            variant: "destructive",
          });
          return;
        }

        if (tokenData && tokenData.token) {
          console.log('Token received, joining as viewer...');
          await joinChannel({
            appId: tokenData.appId,
            token: tokenData.token,
            channelName: tokenData.channelName,
            uid: String(tokenData.uid),
          });
        } else {
          console.error('No token in response:', tokenData);
          toast({
            title: "Connection Error",
            description: tokenData?.error || "Failed to join the live session",
            variant: "destructive",
          });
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
      // Decrement viewer count on leave
      leaveChannel();
      if (sessionId) {
        supabase
          .from("live_sessions")
          .update({ viewer_count: Math.max((session?.viewer_count || 1) - 1, 0) })
          .eq("id", sessionId);
      }
      
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    await sendChatMessage(chatInput);
    setChatInput('');
  };

  const handleRaiseHand = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (hasRaisedHand) {
      await lowerHand(user.id);
      setHasRaisedHand(false);
    } else {
      await raiseHand();
      setHasRaisedHand(true);
    }
  };

  // Play remote videos
  useEffect(() => {
    if (remoteUsers.length > 0 && videoRef.current && joined) {
      const remoteUser = remoteUsers[0];
      if (remoteUser.videoTrack) {
        remoteUser.videoTrack.play(videoRef.current);
      }
    }
  }, [remoteUsers, joined]);

  if (loading || !session) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="h-screen flex bg-background">
      {/* Main Video Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-card border-b p-3">
          <div className="flex items-center gap-3 mb-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/live-now")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <Badge className="bg-red-500">LIVE</Badge>
            <Badge variant="secondary" className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {session.viewer_count || 0} watching
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={teacher?.avatar_url} />
              <AvatarFallback className="bg-primary text-primary-foreground">
                {teacher?.first_name?.[0]}{teacher?.last_name?.[0]}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="font-semibold">{session.title}</h1>
              <p className="text-sm text-muted-foreground">
                Tr. {teacher?.first_name} {teacher?.last_name} • {session.class_level.replace("_", " ").toUpperCase()} • {session.subject}
              </p>
            </div>
          </div>
        </div>

        {/* Video Container */}
        <div className="flex-1 relative bg-black">
          <div ref={videoRef} className="w-full h-full" />
        </div>

        {/* Controls */}
        <div className="bg-card border-t p-4 flex items-center justify-center">
          <Button
            onClick={handleRaiseHand}
            variant={hasRaisedHand ? "default" : "secondary"}
            size="lg"
            className="gap-2"
          >
            <Hand className="h-5 w-5" />
            {hasRaisedHand ? 'Lower Hand' : 'Raise Hand'}
          </Button>
        </div>
      </div>

      {/* Chat Sidebar */}
      <div className="w-80 border-l bg-card flex flex-col">
        {/* Chat Header */}
        <div className="p-3 border-b">
          <h3 className="font-semibold">Live Chat</h3>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-3">
          {chatMessages.map((msg) => (
            <div key={msg.id} className="mb-3">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <p className="text-xs font-medium">{msg.userName}</p>
                  <p className="text-sm">{msg.message}</p>
                </div>
                {raisedHands.has(msg.userId) && (
                  <Hand className="h-4 w-4 text-yellow-600" />
                )}
              </div>
            </div>
          ))}
        </ScrollArea>

        {/* Chat Input */}
        <div className="p-3 border-t">
          <div className="flex gap-2">
            <Input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type a message..."
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
            />
            <Button onClick={handleSendMessage} size="icon">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JoinLive;
