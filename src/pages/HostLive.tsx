import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useLiveSessions } from "@/hooks/useLiveSessions";
import { PhoneOff, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const HostLive = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { endLiveSession } = useLiveSessions();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSession = async () => {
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

      setSession(data);
      setLoading(false);
    };

    fetchSession();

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
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const handleEndSession = async () => {
    if (sessionId) {
      await endLiveSession(sessionId);
      navigate("/live-now");
    }
  };

  if (loading || !session) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  const jitsiDomain = "meet.jit.si";
  const roomName = session.room_name;

  return (
    <div className="h-screen flex flex-col bg-black">
      {/* Header */}
      <div className="bg-background border-b p-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">{session.title}</h1>
          <p className="text-sm text-muted-foreground">
            {session.class_level.replace("_", " ").toUpperCase()} • {session.subject}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="secondary" className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            {session.viewer_count} watching
          </Badge>
          <Badge className="bg-red-500">LIVE</Badge>
        </div>
      </div>

      {/* Jitsi iframe */}
      <iframe
        src={`https://${jitsiDomain}/${roomName}#config.startWithAudioMuted=false&config.startWithVideoMuted=false`}
        allow="camera; microphone; fullscreen; display-capture"
        className="flex-1 w-full border-0"
      />

      {/* Footer */}
      <div className="bg-background border-t p-4 flex justify-center">
        <Button
          onClick={handleEndSession}
          variant="destructive"
          size="lg"
          className="gap-2"
        >
          <PhoneOff className="h-5 w-5" />
          End Live Session
        </Button>
      </div>
    </div>
  );
};

export default HostLive;
