import type { User } from "@supabase/supabase-js";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import VideoCommentThreadPanel from "./VideoCommentThreadPanel";

interface VideoCommentsProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string | null;
  currentUser: User | null;
  onCommentAdded?: (count: number) => void;
}

const VideoComments = ({ isOpen, onClose, videoId, currentUser, onCommentAdded }: VideoCommentsProps) => (
  <Sheet open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent side="bottom" aria-describedby={undefined} className="video-surface-theme flex h-[75dvh] max-h-[900px] flex-col gap-0 rounded-t-xl border-border bg-background p-0 text-foreground">
      <SheetHeader className="sr-only"><SheetTitle>Video comments</SheetTitle></SheetHeader>
      {isOpen && videoId && <VideoCommentThreadPanel key={videoId} videoId={videoId} currentUser={currentUser} onCountChange={onCommentAdded} showHeading />}
    </SheetContent>
  </Sheet>
);
export default VideoComments;
