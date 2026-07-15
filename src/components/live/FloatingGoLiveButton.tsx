import { Button } from "@/components/ui/button";
import { Video } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolOwnerStatus } from "@/hooks/useSchoolOwnerStatus";

export const FloatingGoLiveButton = () => {
  const navigate = useNavigate();
  const { isBlockedByPendingSchool, pendingSchool } = useSchoolOwnerStatus();

  return (
    <Button
      onClick={() => isBlockedByPendingSchool ? navigate("/school-dashboard") : navigate("/go-live")}
      className="fixed bottom-20 right-6 h-14 w-14 rounded-full shadow-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground z-50 lg:hidden"
      size="icon"
      title={isBlockedByPendingSchool ? `${pendingSchool?.name ?? "Your school"} is still under review` : "Go Live"}
    >
      <Video className="h-6 w-6" />
    </Button>
  );
};
