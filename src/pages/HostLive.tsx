import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useLiveSessions } from "@/hooks/useLiveSessions";
import { useAgoraLive } from "@/hooks/useAgoraLive";
import { PhoneOff, Users, Mic, MicOff, Video, VideoOff, Monitor, Send, Hand } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const HostLive = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { endLiveSession } = useLiveSessions();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const videoRef = useRef<HTMLDivElement>(null);
  
  const {
    localVideoTrack,
    remoteUsers,
    isMuted,
    isVideoOff,
    isScreenSharing,
    chatMessages,
    raisedHands,
    joined,
    joinChannel,
    leaveChannel,
    toggleMicrophone,
    toggleCamera,
    toggleScreenShare,
    sendChatMessage,
    lowerHand,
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

        // Check if current user is the host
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

        // Ensure room_name is short enough (max 64 bytes)
        let channelName = data.room_name;
        if (channelName.length > 60) {
          channelName = `s${data.id.substring(0, 12)}`;
        }

        console.log('Requesting Agora token for channel:', channelName);

        // Get Agora token with numeric UID for better compatibility
        const numericUid = Math.floor(Math.random() * 100000) + 1;
        const { data: tokenData, error: tokenError } = await supabase.functions.invoke('agora-token', {
          body: {
            channelName: channelName,
            uid: numericUid,
            role: 1, // Host role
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

        if (tokenData && tokenData.token) {
          console.log('Token received, joining channel...');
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
            description: tokenData?.error || "Failed to get streaming token",
            variant: "destructive",
          });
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
      leaveChannel();
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const handleEndSession = async () => {
    if (sessionId) {
      await leaveChannel();
      await endLiveSession(sessionId);
      navigate("/live-now");
    }
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    await sendChatMessage(chatInput);
    setChatInput('');
  };

  // Play local video
  useEffect(() => {
    if (localVideoTrack && videoRef.current && joined) {
      localVideoTrack.play(videoRef.current);
    }
  }, [localVideoTrack, joined]);

  if (loading || !session) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="h-screen flex bg-background">
      {/* Main Video Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-card border-b p-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold">{session.title}</h1>
            <p className="text-sm text-muted-foreground">
              {session.class_level.replace("_", " ").toUpperCase()} • {session.subject}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {session.viewer_count || 0} watching
            </Badge>
            <Badge className="bg-red-500">LIVE</Badge>
          </div>
        </div>

        {/* Video Container */}
        <div className="flex-1 relative bg-black">
          <div ref={videoRef} className="w-full h-full" />
        </div>

        {/* Controls */}
        <div className="bg-card border-t p-4 flex items-center justify-center gap-3">
          <Button
            onClick={toggleMicrophone}
            variant={isMuted ? "destructive" : "secondary"}
            size="lg"
          >
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </Button>
          
          <Button
            onClick={toggleCamera}
            variant={isVideoOff ? "destructive" : "secondary"}
            size="lg"
          >
            {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </Button>

          <Button
            onClick={toggleScreenShare}
            variant={isScreenSharing ? "default" : "secondary"}
            size="lg"
          >
            <Monitor className="h-5 w-5" />
          </Button>

          <Button
            onClick={handleEndSession}
            variant="destructive"
            size="lg"
            className="gap-2 ml-auto"
          >
            <PhoneOff className="h-5 w-5" />
            End Live
          </Button>
        </div>
      </div>

      {/* Chat Sidebar */}
      <div className="w-80 border-l bg-card flex flex-col">
        {/* Chat Header */}
        <div className="p-3 border-b">
          <h3 className="font-semibold">Live Chat</h3>
        </div>

        {/* Raised Hands */}
        {raisedHands.size > 0 && (
          <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border-b">
            <div className="flex items-center gap-2 text-sm">
              <Hand className="h-4 w-4 text-yellow-600" />
              <span className="font-medium">{raisedHands.size} hand(s) raised</span>
            </div>
          </div>
        )}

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
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => lowerHand(msg.userId)}
                  >
                    <Hand className="h-4 w-4 text-yellow-600" />
                  </Button>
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

export default HostLive;
