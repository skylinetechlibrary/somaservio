import { CheckCircle2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface VerifiedBadgeProps {
  isVerified?: boolean;
  className?: string;
}

const VerifiedBadge = ({ isVerified, className = "" }: VerifiedBadgeProps) => {
  if (!isVerified) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>
          <CheckCircle2 className={`h-5 w-5 text-blue-500 inline-block ${className}`} />
        </TooltipTrigger>
        <TooltipContent>
          <p>Verified User</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default VerifiedBadge;
