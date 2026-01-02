import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Briefcase, Video, User, GraduationCap, MessageCircle, Bot, School, Shield, FileText, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUnreadMessagesCount } from "@/components/MessagesNotificationBadge";
import { useUserRole } from "@/hooks/useUserRole";

const Navigation = () => {
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const unreadCount = useUnreadMessagesCount();
  const { isAdmin, isExamBoard } = useUserRole();

  useEffect(() => {
    checkAuth();
    const {
      data: {
        subscription
      }
    } = supabase.auth.onAuthStateChange(() => {
      checkAuth();
    });
    return () => subscription.unsubscribe();
  }, []);

  const checkAuth = async () => {
    const {
      data: {
        user
      }
    } = await supabase.auth.getUser();
    setIsAuthenticated(!!user);
  };

  const navItems = [{
    path: "/library",
    icon: BookOpen,
    label: "Library",
    title: "Library"
  }, {
    path: "/schools",
    icon: School,
    label: "Schools",
    title: "Schools"
  }, {
    path: "/videos",
    icon: Video,
    label: "Videos",
    title: "Videos"
  }, {
    path: "/exams",
    icon: FileText,
    label: "Exams",
    title: "Exams"
  }, {
    path: "/services",
    icon: ShoppingBag,
    label: "SSS",
    title: "Services & Supplies"
  }, {
    path: "/ai-tutor",
    icon: Bot,
    label: "AI Tutor",
    title: "AI Tutor",
    requiresAuth: true
  }, {
    path: "/jobs",
    icon: Briefcase,
    label: "Jobs",
    title: "Jobs"
  }, {
    path: "/messages",
    icon: MessageCircle,
    label: "Chat",
    title: "Messages",
    requiresAuth: true
  }, {
    path: "/admin",
    icon: Shield,
    label: "Admin",
    title: "Admin",
    requiresAuth: true,
    requiresAdmin: true
  }, {
    path: "/exam-board",
    icon: GraduationCap,
    label: "E-Board",
    title: "E-Board",
    requiresAuth: true,
    requiresExamBoard: true
  }, {
    path: "/profile",
    icon: User,
    label: "Profile",
    title: "Profile"
  }];

  const filteredNavItems = navItems.filter(item => {
    if (item.requiresAuth && !isAuthenticated) return false;
    if (item.requiresAdmin && !isAdmin) return false;
    if (item.requiresExamBoard && !isExamBoard) return false;
    return true;
  });

  return <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border shadow-lg z-50 md:hidden">
      <div className="w-full px-1 py-1 flex items-center overflow-x-auto scrollbar-hide">
        {filteredNavItems.map(item => {
        const Icon = item.icon;
        const isActive = location.pathname === item.path;
        return <Link key={item.path} to={item.path} className="flex-shrink-0 min-w-[48px]">
            <Button variant={isActive ? "default" : "ghost"} size="sm" className={cn("w-full flex flex-col items-center gap-0 h-auto py-1 px-1 relative", isActive && "bg-primary text-primary-foreground")}>
              <div className="relative">
                <Icon className="h-4 w-4" />
                {item.title === "Messages" && unreadCount > 0 && <Badge variant="destructive" className="absolute -top-2 -right-2 h-4 min-w-[16px] px-1 text-[9px] rounded-full p-0 flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Badge>}
              </div>
              <span className="text-[8px] leading-none mt-0.5 truncate w-full text-center">{item.label}</span>
            </Button>
          </Link>;
      })}
      </div>
    </nav>;
};

export default Navigation;