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
      className="w-full cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98] rounded-lg border bg-card text-card-foreground shadow-sm overflow-hidden"
    >
      <div className="flex items-center gap-3 p-3">
        {/* Heartbeat Avatar */}
        <div className="flex-shrink-0 relative">
          {/* Outer glow pulse */}
          <div className="absolute inset-0 rounded-full bg-red-500/30 blur-md animate-heartbeat-glow" />
          
          {/* Red ring with heartbeat */}
          <div className="relative rounded-full p-[3px] bg-gradient-to-br from-red-500 to-red-600 animate-heartbeat">
            <Avatar className="h-12 w-12 border-2 border-background animate-heartbeat-avatar">
              <AvatarImage src={avatarUrl} alt={teacherName} />
              <AvatarFallback className="bg-primary text-primary-foreground text-sm font-bold">
                {teacherName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-sm truncate text-foreground">{title}</p>
          </div>
          <p className="text-xs text-muted-foreground truncate">Tr. {teacherName}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-medium">
              {classLevel}
            </Badge>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-medium">
              {subject}
            </Badge>
          </div>
        </div>

        {/* Right side: LIVE + viewers */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0">
          <Badge className="bg-red-500 hover:bg-red-500 text-white text-[10px] px-2 py-0 h-4 font-bold animate-pulse">
            LIVE
          </Badge>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Users className="h-2.5 w-2.5" />
            <span>{viewerCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
