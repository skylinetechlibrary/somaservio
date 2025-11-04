import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useNavigate } from "react-router-dom";

interface UserHoverCardProps {
  userId: string;
  userName: string;
  avatarUrl?: string;
  isVerified?: boolean;
  followersCount: number;
  followingCount: number;
  children: React.ReactNode;
}

const UserHoverCard = ({
  userId,
  userName,
  avatarUrl,
  isVerified,
  followersCount,
  followingCount,
  children,
}: UserHoverCardProps) => {
  const navigate = useNavigate();

  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        {children}
      </HoverCardTrigger>
      <HoverCardContent className="w-80">
        <div className="flex gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={avatarUrl} />
            <AvatarFallback>{userName.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold">{userName}</h4>
              <VerifiedBadge isVerified={isVerified} className="h-4 w-4" />
            </div>
            <div className="flex gap-4 text-sm text-muted-foreground">
              <div>
                <span className="font-semibold text-foreground">{followersCount}</span> Followers
              </div>
              <div>
                <span className="font-semibold text-foreground">{followingCount}</span> Following
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              onClick={() => navigate(`/user/${userId}`)}
            >
              View Profile
            </Button>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
};

export default UserHoverCard;
