import { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Heart, Send, Reply, MoreHorizontal, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface Comment {
  id: string;
  content: string;
  user_id: string;
  parent_id: string | null;
  likes_count: number;
  created_at: string;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
  };
  replies?: Comment[];
}

interface VideoCommentsProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string | null;
  currentUser: any;
}

const VideoComments = ({ isOpen, onClose, videoId, currentUser }: VideoCommentsProps) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && videoId) {
      fetchComments();
    }
  }, [isOpen, videoId]);

  const fetchComments = async () => {
    if (!videoId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("video_comments")
        .select("*")
        .eq("video_id", videoId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Fetch user profiles separately
      const userIds = [...new Set((data || []).map(c => c.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url")
        .in("id", userIds);

      const profileMap = new Map((profiles || []).map(p => [p.id, p]));

      // Organize into parent-child structure with user data
      const commentsWithUsers = (data || []).map(c => ({
        ...c,
        user: profileMap.get(c.user_id)
      }));

      const parentComments = commentsWithUsers.filter(c => !c.parent_id);
      const childComments = commentsWithUsers.filter(c => c.parent_id);

      const organized = parentComments.map(parent => ({
        ...parent,
        replies: childComments.filter(child => child.parent_id === parent.id)
      }));

      setComments(organized as Comment[]);
    } catch (error) {
      console.error("Error fetching comments:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!currentUser) {
      toast.error("Please login to comment");
      return;
    }
    if (!newComment.trim() || !videoId) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from("video_comments").insert({
        video_id: videoId,
        user_id: currentUser.id,
        content: newComment.trim(),
        parent_id: replyTo?.id || null
      });

      if (error) throw error;

      // Update comments count
      const { data: video } = await supabase
        .from("videos")
        .select("comments_count")
        .eq("id", videoId)
        .single();

      await supabase.from("videos").update({
        comments_count: (video?.comments_count || 0) + 1
      }).eq("id", videoId);

      setNewComment("");
      setReplyTo(null);
      fetchComments();
      toast.success("Comment added");
    } catch (error) {
      console.error("Error adding comment:", error);
      toast.error("Failed to add comment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      const { error } = await supabase
        .from("video_comments")
        .delete()
        .eq("id", commentId);

      if (error) throw error;

      // Update comments count
      if (videoId) {
        const { data: video } = await supabase
          .from("videos")
          .select("comments_count")
          .eq("id", videoId)
          .single();

        await supabase.from("videos").update({
          comments_count: Math.max(0, (video?.comments_count || 1) - 1)
        }).eq("id", videoId);
      }

      fetchComments();
      toast.success("Comment deleted");
    } catch (error) {
      console.error("Error deleting comment:", error);
      toast.error("Failed to delete comment");
    }
  };

  const CommentItem = ({ comment, isReply = false }: { comment: Comment; isReply?: boolean }) => (
    <div className={cn("flex gap-3", isReply && "ml-10")}>
      <Avatar className="h-8 w-8 flex-shrink-0">
        <AvatarImage src={comment.user?.avatar_url || ""} />
        <AvatarFallback>{comment.user?.first_name?.[0] || "U"}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm">
            {comment.user?.first_name} {comment.user?.last_name}
          </span>
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
          </span>
        </div>
        <p className="text-sm mt-1 break-words">{comment.content}</p>
        <div className="flex items-center gap-4 mt-2">
          <button className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <Heart className="h-3 w-3" />
            {comment.likes_count || 0}
          </button>
          {!isReply && (
            <button
              onClick={() => setReplyTo(comment)}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              <Reply className="h-3 w-3" />
              Reply
            </button>
          )}
          {currentUser?.id === comment.user_id && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="text-xs text-muted-foreground hover:text-foreground">
                  <MoreHorizontal className="h-3 w-3" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => handleDelete(comment.id)} className="text-destructive">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="bottom" className="h-[70vh] rounded-t-xl">
        <SheetHeader className="border-b pb-3">
          <SheetTitle className="text-center">
            {comments.length} Comments
          </SheetTitle>
        </SheetHeader>

        <ScrollArea className="flex-1 h-[calc(100%-120px)] py-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No comments yet. Be the first!
            </div>
          ) : (
            <div className="space-y-4">
              {comments.map((comment) => (
                <div key={comment.id}>
                  <CommentItem comment={comment} />
                  {comment.replies?.map((reply) => (
                    <div key={reply.id} className="mt-3">
                      <CommentItem comment={reply} isReply />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Reply indicator */}
        {replyTo && (
          <div className="flex items-center justify-between bg-muted px-3 py-2 rounded-t-lg">
            <span className="text-sm text-muted-foreground">
              Replying to @{replyTo.user?.first_name}
            </span>
            <button onClick={() => setReplyTo(null)} className="text-xs text-primary">
              Cancel
            </button>
          </div>
        )}

        {/* Input */}
        <div className="flex items-center gap-2 pt-3 border-t">
          <Avatar className="h-8 w-8">
            <AvatarImage src={currentUser?.user_metadata?.avatar_url || ""} />
            <AvatarFallback>U</AvatarFallback>
          </Avatar>
          <Input
            placeholder={currentUser ? "Add a comment..." : "Login to comment"}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            disabled={!currentUser || submitting}
            className="flex-1"
          />
          <Button
            size="icon"
            onClick={handleSubmit}
            disabled={!newComment.trim() || submitting}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default VideoComments;
