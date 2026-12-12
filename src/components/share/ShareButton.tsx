import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Forward as Share2 } from "lucide-react";
import ShareDialog from "./ShareDialog";
import { buildShareMetadata } from "@/lib/share/shareContent";
import type { ShareContentType } from "@/lib/share/types";

interface ShareButtonProps {
  type: ShareContentType;
  /** The already-loaded row for this content. */
  row: any;
  className?: string;
  variant?: "outline" | "ghost" | "secondary" | "default";
  size?: "sm" | "icon" | "default";
  label?: string;
  onShared?: () => void;
}

/** Universal share trigger — same behaviour for every content type. */
const ShareButton = ({
  type,
  row,
  className,
  variant = "ghost",
  size = "sm",
  label,
  onShared,
}: ShareButtonProps) => {
  const [open, setOpen] = useState(false);
  const meta = row ? buildShareMetadata(type, row) : null;

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        aria-label={label || `Share ${meta?.typeLabel?.toLowerCase() || type}`}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen(true);
        }}
      >
        <Share2 className="h-4 w-4" />
        {label && <span className="ml-1">{label}</span>}
      </Button>
      <ShareDialog open={open} onOpenChange={setOpen} meta={meta} row={row} onShared={onShared} />
    </>
  );
};

export default ShareButton;
