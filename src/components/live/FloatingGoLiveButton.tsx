import { Button } from "@/components/ui/button";
import { Video } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";

export const FloatingGoLiveButton = () => {
  const navigate = useNavigate();
  const { requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();

  return (
    <>
      {approvalDialog}
      <Button
        onClick={() => { if (requireApproval()) navigate("/go-live"); }}
        className="fixed bottom-20 right-6 h-14 w-14 rounded-full shadow-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground z-50 lg:hidden"
        size="icon"
        title="Go Live"
      >
        <Video className="h-6 w-6" />
      </Button>
    </>
  );
};
