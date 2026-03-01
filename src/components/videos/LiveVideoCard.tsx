import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Users, Radio } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface LiveSession {
  id: string;
  title: string;
  subject: string;
  class_level: string;
  viewer_count: number;
  room_name: string;
  teacher: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
    is_verified: boolean;
  };
}

interface LiveVideoCardProps {
  session: LiveSession;
}

const LiveVideoCard = ({ session }: LiveVideoCardProps) => {
  const navigate = useNavigate();

  const handleJoin = () => {
    navigate(`/join-live/${session.id}`);
  };

  return (
    <div
      onClick={handleJoin}
      className="relative h-full w-full bg-gradient-to-br from-red-900 via-purple-900 to-black flex flex-col items-center justify-center cursor-pointer"
    >
      {/* Live indicator */}
      <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
        <Badge variant="destructive" className="flex items-center gap-1 animate-pulse">
          <Radio className="h-3 w-3" />
          LIVE
        </Badge>
        <Badge variant="secondary" className="flex items-center gap-1">
          <Users className="h-3 w-3" />
          {session.viewer_count}
        </Badge>
      </div>

      {/* Teacher avatar with TikTok-style animated ring */}
      <div className="relative mb-6">
        {/* Outer glow pulse */}
        <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-red-500/30 via-pink-500/30 to-purple-500/30 animate-[pulse_2s_ease-in-out_infinite] blur-xl" />
        {/* Spinning gradient ring */}
        <div className="absolute -inset-2 rounded-full bg-gradient-to-tr from-red-500 via-pink-500 to-purple-500 animate-[spin_3s_linear_infinite]" />
        {/* Background cutout */}
        <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-red-900 via-purple-900 to-black" />
        
        <div className="relative">
          <Avatar className="h-32 w-32 border-2 border-background">
            <AvatarImage src={session.teacher.avatar_url || ""} />
            <AvatarFallback className="text-4xl bg-primary text-primary-foreground">
              {session.teacher.first_name?.[0]}
            </AvatarFallback>
          </Avatar>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-red-500 text-white text-xs px-3 py-0.5 rounded-full font-bold border-2 border-background">
            LIVE
          </div>
        </div>
      </div>

      {/* Session info */}
      <div className="text-center px-6">
        <h2 className="text-white text-xl font-bold mb-2">{session.title}</h2>
        <p className="text-white/80 text-lg mb-1">
          {session.teacher.first_name} {session.teacher.last_name}
        </p>
        <div className="flex items-center justify-center gap-2 mt-3">
          <Badge variant="secondary" className="bg-white/20 text-white border-0">
            {session.subject}
          </Badge>
          <Badge variant="secondary" className="bg-white/20 text-white border-0">
            {session.class_level.replace("_", " ")}
          </Badge>
        </div>
      </div>

      {/* Join CTA */}
      <div className="absolute bottom-8 left-0 right-0 text-center">
        <div className="inline-flex items-center gap-2 bg-red-500 text-white px-6 py-3 rounded-full font-semibold animate-bounce">
          <Radio className="h-4 w-4" />
          Tap to Join
        </div>
      </div>

      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-red-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl animate-pulse delay-1000" />
      </div>
    </div>
  );
};

export default LiveVideoCard;
