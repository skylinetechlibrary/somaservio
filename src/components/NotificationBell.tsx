import { useState, useEffect, useRef } from "react";
import { Bell, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface Notification {
  id: string;
  type: string;
  message: string;
  is_read: boolean;
  created_at: string;
  related_id: string | null;
  related_type: string | null;
}

const SwipeableNotification = ({
  notification,
  onDelete,
  onClick,
}: {
  notification: Notification;
  onDelete: (id: string) => void;
  onClick: (n: Notification) => void;
}) => {
  const startX = useRef(0);
  const currentX = useRef(0);
  const itemRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    isDragging.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current || !itemRef.current) return;
    currentX.current = e.touches[0].clientX - startX.current;
    const clamped = Math.max(-100, Math.min(100, currentX.current));
    itemRef.current.style.transform = `translateX(${clamped}px)`;
    itemRef.current.style.opacity = `${1 - Math.abs(clamped) / 150}`;
  };

  const handleTouchEnd = () => {
    isDragging.current = false;
    if (!itemRef.current) return;
    if (Math.abs(currentX.current) > 80) {
      itemRef.current.style.transform = `translateX(${currentX.current > 0 ? 300 : -300}px)`;
      itemRef.current.style.opacity = "0";
      setTimeout(() => onDelete(notification.id), 200);
    } else {
      itemRef.current.style.transform = "translateX(0)";
      itemRef.current.style.opacity = "1";
    }
    currentX.current = 0;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    startX.current = e.clientX;
    isDragging.current = true;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !itemRef.current) return;
    currentX.current = e.clientX - startX.current;
    const clamped = Math.max(-100, Math.min(100, currentX.current));
    itemRef.current.style.transform = `translateX(${clamped}px)`;
    itemRef.current.style.opacity = `${1 - Math.abs(clamped) / 150}`;
  };

  const handleMouseUp = () => {
    isDragging.current = false;
    if (!itemRef.current) return;
    if (Math.abs(currentX.current) > 80) {
      itemRef.current.style.transform = `translateX(${currentX.current > 0 ? 300 : -300}px)`;
      itemRef.current.style.opacity = "0";
      setTimeout(() => onDelete(notification.id), 200);
    } else {
      itemRef.current.style.transform = "translateX(0)";
      itemRef.current.style.opacity = "1";
    }
    currentX.current = 0;
  };

  return (
    <div className="relative overflow-hidden">
      {/* Delete background */}
      <div className="absolute inset-0 flex items-center justify-between px-4 bg-destructive text-destructive-foreground">
        <Trash2 className="h-4 w-4" />
        <Trash2 className="h-4 w-4" />
      </div>
      <div
        ref={itemRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          if (isDragging.current) handleMouseUp();
        }}
        onClick={() => {
          if (Math.abs(currentX.current) < 5) onClick(notification);
        }}
        className={`p-4 cursor-pointer hover:bg-accent transition-all relative bg-background select-none ${
          !notification.is_read ? "bg-blue-50 dark:bg-blue-950" : ""
        }`}
        style={{ transition: "transform 0.2s ease, opacity 0.2s ease" }}
      >
        <p className="text-sm">{notification.message}</p>
        <p className="text-xs text-muted-foreground mt-1">
          {new Date(notification.created_at).toLocaleString()}
        </p>
      </div>
    </div>
  );
};

const NotificationBell = ({ className = "", display = "popover" }: { className?: string; display?: "popover" | "page" } = {}) => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetchNotifications();
    subscribeToNotifications();
  }, []);

  const fetchNotifications = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (!error && data) {
      setNotifications(data);
      setUnreadCount(data.filter((n) => !n.is_read).length);
    }
  };

  const subscribeToNotifications = () => {
    const channel = supabase
      .channel("notifications-changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, () => {
        fetchNotifications();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  };

  const markAsRead = async (notificationId: string) => {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId);
    if (!error) fetchNotifications();
  };

  const deleteNotification = async (notificationId: string) => {
    const { data: deletedRows, error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId)
      .select("id");
    if (!error && deletedRows && deletedRows.length > 0) {
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      setUnreadCount((prev) => {
        const deleted = notifications.find((n) => n.id === notificationId);
        return deleted && !deleted.is_read ? prev - 1 : prev;
      });
    } else {
      toast.error("Failed to delete notification");
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    await markAsRead(notification.id);
    setOpen(false);
    const t = (notification.related_type || '').toLowerCase();
    const id = notification.related_id;
    const routes: Record<string, string> = {
      resource: id ? `/library?resource=${id}` : '/library',
      resources: id ? `/library?resource=${id}` : '/library',
      video: id ? `/videos?video=${id}` : '/videos',
      videos: id ? `/videos?video=${id}` : '/videos',
      job: id ? `/jobs?job=${id}` : '/jobs',
      jobs: id ? `/jobs?job=${id}` : '/jobs',
      job_application: '/my-applications',
      application: '/my-applications',
      user: id ? `/profile/${id}` : '/profile',
      profile: id ? `/profile/${id}` : '/profile',
      school: id ? `/schools/${id}` : '/schools',
      school_update: id ? `/schools/${id}` : '/schools',
      update: id ? `/schools/${id}` : '/schools',
      message: id ? `/messages?conversation=${id}` : '/messages',
      chat: id ? `/messages?conversation=${id}` : '/messages',
      conversation: id ? `/messages?conversation=${id}` : '/messages',
      exam: id ? `/exams?exam=${id}` : '/exams',
      exam_order: '/exams',
      service: id ? `/services/${id}` : '/services',
      anthem: '/anthems',
      live: id ? `/join-live/${id}` : '/live-now',
      live_session: id ? `/join-live/${id}` : '/live-now',
    };
    const dest = routes[t] || '/';
    navigate(dest);
  };

  const markAllAsRead = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    if (error) {
      toast.error("Failed to mark all as read");
    } else {
      fetchNotifications();
    }
  };

  const content = (
    <>
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-semibold">Notifications</h3>
          <div className="flex items-center gap-1">
            <p className="text-[10px] text-muted-foreground">Swipe to delete</p>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={markAllAsRead}>
                Mark all read
              </Button>
            )}
          </div>
        </div>
        <ScrollArea className={display === "page" ? "h-[calc(100dvh-220px)] min-h-64" : "h-[400px]"}>
          {notifications.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">No notifications yet</div>
          ) : (
            <div className="divide-y">
              {notifications.map((notification) => (
                <SwipeableNotification
                  key={notification.id}
                  notification={notification}
                  onDelete={deleteNotification}
                  onClick={handleNotificationClick}
                />
              ))}
            </div>
          )}
        </ScrollArea>
    </>
  );

  if (display === "page") return <section className={className}>{content}</section>;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications" className={`relative mx-0.5 ${className}`}>
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">{content}</PopoverContent>
    </Popover>
  );
};

export default NotificationBell;
