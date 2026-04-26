import { Button } from "@/components/ui/button";
import { Video } from "lucide-react";
import { useNavigate } from "react-router-dom";

export const FloatingGoLiveButton = () => {
  const navigate = useNavigate();

  return (
    <Button
      onClick={() => navigate("/go-live")}
      className="fixed bottom-20 right-6 h-14 w-14 rounded-full shadow-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground z-50 lg:hidden"
      size="icon"
    >
      <Video className="h-6 w-6" />
    </Button>
  );
};
