import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";

interface LiveProfileCardProps {
  teacherName: string;
  avatarUrl?: string;
  classLevel: string;
  subject: string;
  title: string;
  viewerCount: number;
  onClick: () => void;
}

export const LiveProfileCard = ({
  teacherName,
  avatarUrl,
  classLevel,
  subject,
  title,
  viewerCount,
  onClick,
}: LiveProfileCardProps) => {
  return (
    <div
      onClick={onClick}
      className="flex-shrink-0 w-28 cursor-pointer transition-transform hover:scale-105 active:scale-95"
    >
      {/* Avatar with animated live ring */}
      <div className="relative flex items-center justify-center">
        {/* Outer pulsing ring */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-[88px] w-[88px] rounded-full bg-gradient-to-tr from-red-500 via-pink-500 to-orange-400 animate-[pulse_2s_ease-in-out_infinite] opacity-80" />
        </div>
        {/* Inner spinning gradient ring */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-[84px] w-[84px] rounded-full bg-gradient-to-tr from-red-500 via-rose-500 to-orange-400 animate-[spin_4s_linear_infinite]" />
        </div>
        {/* Background cutout */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-[76px] w-[76px] rounded-full bg-background" />
        </div>

        {/* Avatar */}
        <Avatar className="h-[72px] w-[72px] relative z-10 border-2 border-background">
          <AvatarImage src={avatarUrl} alt={teacherName} />
          <AvatarFallback className="bg-primary text-primary-foreground text-lg font-bold">
            {teacherName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)}
          </AvatarFallback>
        </Avatar>
        
        {/* LIVE badge */}
        <Badge className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-20 bg-red-500 hover:bg-red-500 text-white text-[10px] px-2 py-0 h-4 font-bold border-2 border-background shadow-lg">
          LIVE
        </Badge>
      </div>

      {/* Info */}
      <div className="mt-3 text-center space-y-0.5">
        <p className="font-semibold text-xs truncate px-1">{title}</p>
        <p className="text-[10px] text-muted-foreground truncate">
          {classLevel} • {subject}
        </p>
        <p className="text-[10px] font-medium text-foreground truncate">Tr. {teacherName}</p>
        <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
          <Users className="h-2.5 w-2.5" />
          <span>{viewerCount}</span>
        </div>
      </div>
    </div>
  );
};
