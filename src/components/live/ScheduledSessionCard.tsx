import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock } from "lucide-react";
import { format } from "date-fns";

interface ScheduledSessionCardProps {
  teacherName: string;
  avatarUrl?: string;
  classLevel: string;
  subject: string;
  title: string;
  description?: string;
  scheduledFor: string;
  duration: number;
}

export const ScheduledSessionCard = ({
  teacherName,
  avatarUrl,
  classLevel,
  subject,
  title,
  description,
  scheduledFor,
  duration,
}: ScheduledSessionCardProps) => {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex gap-3">
          <Avatar className="h-12 w-12">
            <AvatarImage src={avatarUrl} alt={teacherName} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {teacherName.split(" ").map(n => n[0]).join("").toUpperCase()}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm truncate">{title}</h3>
            <p className="text-xs text-muted-foreground">Tr. {teacherName}</p>
            
            <div className="flex gap-2 mt-2">
              <Badge variant="secondary" className="text-xs">
                {classLevel}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {subject}
              </Badge>
            </div>

            <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                <span>{format(new Date(scheduledFor), "MMM d, h:mm a")}</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>{duration} min</span>
              </div>
            </div>

            {description && (
              <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                {description}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
