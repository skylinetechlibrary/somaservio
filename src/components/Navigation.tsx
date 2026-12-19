import { Link, useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Home, BookOpen, Briefcase, Video, User, GraduationCap, MessageCircle, Bot, School, Shield, FileText, ShoppingBag, Menu, Music, Clapperboard, LayoutDashboard, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUnreadMessagesCount } from "@/components/MessagesNotificationBadge";
import { useUserRole } from "@/hooks/useUserRole";
import { useSchoolMembership } from "@/hooks/useSchoolMembership";
import { useCoursesEnabled, useFeatureAllowsPath, useFeatureEnabled } from "@/hooks/usePlatformFeatures";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import CommunicationBanner from "@/components/CommunicationBanner";

interface NavigationProps {
  /** Portals with their own sticky header pass false so the floating
   *  announcement strip never covers their header controls. */
  showBanner?: boolean;
}

const Navigation = ({ showBanner = true }: NavigationProps = {}) => {
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  
  const { enabled: messagesEnabled } = useFeatureEnabled("messages");
  const unreadCount = useUnreadMessagesCount(menuOpen && messagesEnabled);
  const { isAdmin, isExamBoard } = useUserRole();
  const { isLearner, isTeacher, hasOwnedSchool, dashboardPath, canAccessMySchools, accountType } = useSchoolMembership();
  const { enabled: coursesEnabled } = useCoursesEnabled();
  const allowsPath = useFeatureAllowsPath();

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active) setIsAuthenticated(!!session?.user);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(!!session?.user);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const primaryTabs = [
    { path: "/", icon: Home, label: "Home" },
    { path: "/library", icon: BookOpen, label: "Library" },
    { path: "/schools", icon: School, label: "Schools" },
    { path: "/ai-tutor", icon: Bot, label: "AI Tutor", requiresAuth: true },
    { path: "/videos", icon: Video, label: "Videos" }
  ];

  const menuItems = [
    { path: "/messages", icon: MessageCircle, label: "Chats", requiresAuth: true, showBadge: true },
    { path: "/profile", icon: User, label: "Profile" },
    ...(coursesEnabled ? [{ path: "/courses", icon: GraduationCap, label: "Courses" }] : []),
    ...(canAccessMySchools ? [{ path: "/my-schools", icon: School, label: "My Schools", requiresAuth: true }] : []),
    ...(dashboardPath && (isLearner || isTeacher) ? [{ path: dashboardPath, icon: LayoutDashboard, label: "My Dashboard", requiresAuth: true }] : []),
    ...(hasOwnedSchool ? [{ path: "/school-dashboard", icon: Building2, label: "My School(s)", requiresAuth: true }] : []),
    ...(accountType === "creator" ? [{ path: "/creator", icon: LayoutDashboard, label: "Creator Dashboard", requiresAuth: true }] : []),

    { path: "/anthems", icon: Music, label: "Anthems" },
    { path: "/studio", icon: Clapperboard, label: "Studio", requiresAuth: true },
    { path: "/exams", icon: FileText, label: "Exams" },
    { path: "/services", icon: ShoppingBag, label: "Services" },
    { path: "/jobs", icon: Briefcase, label: "Jobs" },
    { path: "/admin", icon: Shield, label: "Admin", requiresAuth: true, requiresAdmin: true },
    { path: "/exam-board", icon: GraduationCap, label: "Exam Board", requiresAuth: true, requiresExamBoard: true }
  ];

  const filterItem = (item: any) => {
    if (item.requiresAuth && !isAuthenticated) return false;
    if (item.requiresAdmin && !isAdmin) return false;
    if (item.requiresExamBoard && !isExamBoard) return false;
    if (!allowsPath(item.path)) return false;
    
    return true;
  };

  const visiblePrimary = primaryTabs.filter(filterItem);
  const visibleMenu = menuItems.filter(filterItem);
  const isMenuRouteActive = visibleMenu.some((item) => location.pathname === item.path);

  return (
    <>
      {showBanner && (
        <div className="fixed top-2 left-0 right-0 z-50 px-3 lg:hidden pointer-events-none">
          <div className="pointer-events-auto mx-auto max-w-md">
            <CommunicationBanner variant="mobile" dismissible />
          </div>
        </div>
      )}
      <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden">
        <div className="absolute inset-0 backdrop-blur-xl bg-card/80 border-t border-border/50 shadow-[0_-4px_20px_-4px_hsl(var(--foreground)/0.06)]" />
        <div className="relative w-full px-2 py-1.5 flex items-center justify-around">
          {visiblePrimary.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path} className="flex-1">
                <div
                  className={cn(
                    "flex flex-col items-center gap-0 py-1.5 px-1 relative rounded-xl transition-all duration-200",
                    isActive ? "text-accent" : "text-muted-foreground"
                  )}
                >
                  <div className="relative">
                    {isActive && <div className="absolute -inset-1.5 rounded-lg bg-accent/10" />}
                    <Icon className={cn("h-5 w-5 relative z-10", isActive && "stroke-[2.5]")} />
                  </div>
                  <span className={cn("text-[10px] leading-tight mt-1 text-center whitespace-nowrap font-medium", isActive && "font-semibold")}>
                    {item.label}
                  </span>
                </div>
              </Link>
            );
          })}

          {visibleMenu.length > 0 && (
            <button onClick={() => setMenuOpen(true)} className="flex-1">
              <div
                className={cn(
                  "flex flex-col items-center gap-0 py-1.5 px-1 rounded-xl transition-all duration-200",
                  isMenuRouteActive ? "text-accent" : "text-muted-foreground"
                )}
              >
                <div className="relative">
                  <Menu className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <Badge variant="destructive" className="absolute -top-2 -right-3 h-4 min-w-[16px] px-1 text-[9px] rounded-full p-0 flex items-center justify-center z-20">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </Badge>
                  )}
                </div>
                <span className="text-[10px] leading-tight mt-1 font-medium">More</span>
              </div>
            </button>
          )}
        </div>
      </nav>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl p-0">
          <SheetHeader className="px-4 pb-2 pt-4">
            <SheetTitle className="text-left text-sm font-semibold">Menu</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-4 gap-2 px-3 pb-6">
            {visibleMenu.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link key={item.path} to={item.path} onClick={() => setMenuOpen(false)}>
                  <div
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl px-1 py-3 transition-colors",
                      isActive ? "bg-accent/15 text-accent" : "text-foreground hover:bg-muted"
                    )}
                  >
                    <div className="relative">
                      <Icon className="h-5 w-5" />
                      {item.showBadge && unreadCount > 0 && (
                        <Badge variant="destructive" className="absolute -right-3 -top-2 h-4 min-w-[16px] rounded-full p-0 px-1 text-[9px]">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </Badge>
                      )}
                    </div>
                    <span className="text-center text-[10px] font-medium leading-tight">{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

    </>
  );
};

export default Navigation;
