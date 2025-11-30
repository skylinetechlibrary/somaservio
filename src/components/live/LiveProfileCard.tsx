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
      className="flex-shrink-0 w-64 cursor-pointer transition-transform hover:scale-105"
    >
      <div className="relative">
        {/* Animated ring */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-r from-red-500 via-pink-500 to-red-500 animate-pulse" />
        <div className="absolute inset-1 rounded-full bg-background" />
        
        {/* Avatar */}
        <div className="relative p-2">
          <Avatar className="h-20 w-20 mx-auto border-2 border-background">
            <AvatarImage src={avatarUrl} alt={teacherName} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {teacherName.split(" ").map(n => n[0]).join("").toUpperCase()}
            </AvatarFallback>
          </Avatar>
          
          {/* Live badge */}
          <Badge className="absolute bottom-0 right-1/2 transform translate-x-1/2 translate-y-1/2 bg-red-500 text-white text-xs px-2 py-0.5">
            LIVE
          </Badge>
        </div>
      </div>

      {/* Info */}
      <div className="mt-3 text-center space-y-1">
        <p className="font-semibold text-sm truncate">{title}</p>
        <p className="text-xs text-muted-foreground">
          {classLevel} • {subject}
        </p>
        <p className="text-xs font-medium text-foreground">Tr. {teacherName}</p>
        <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <Users className="h-3 w-3" />
          <span>{viewerCount} learning</span>
        </div>
      </div>
    </div>
  );
};
