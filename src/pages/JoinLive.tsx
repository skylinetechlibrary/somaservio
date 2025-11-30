import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const JoinLive = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [teacher, setTeacher] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSession = async () => {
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
    };

    fetchSession();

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
      supabase
        .from("live_sessions")
        .update({ viewer_count: Math.max((session?.viewer_count || 1) - 1, 0) })
        .eq("id", sessionId);
      
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  if (loading || !session) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  const jitsiDomain = "meet.jit.si";
  const roomName = session.room_name;

  return (
    <div className="h-screen flex flex-col bg-black">
      {/* Header */}
      <div className="bg-background border-b p-4">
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
            {session.viewer_count} watching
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

      {/* Jitsi iframe */}
      <iframe
        src={`https://${jitsiDomain}/${roomName}#config.startWithAudioMuted=true&config.startWithVideoMuted=true`}
        allow="camera; microphone; fullscreen; display-capture"
        className="flex-1 w-full border-0"
      />
    </div>
  );
};

export default JoinLive;
