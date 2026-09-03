import ShareDialog from "@/components/share/ShareDialog";
import { buildShareMetadata } from "@/lib/share/shareContent";

interface VideoShareDialogProps {
  isOpen: boolean;
  onClose: () => void;
  video: {
    id: string;
    title: string;
    description?: string | null;
    thumbnail_url?: string | null;
    subject?: string | null;
    class?: string | null;
  } | null;
}

/** Thin wrapper over the universal SOMA KONNECT share engine. */
const VideoShareDialog = ({ isOpen, onClose, video }: VideoShareDialogProps) => (
  <ShareDialog
    open={isOpen && !!video}
    onOpenChange={(open) => !open && onClose()}
    meta={video ? buildShareMetadata("video", video) : null}
    row={video}
  />
);

export default VideoShareDialog;
