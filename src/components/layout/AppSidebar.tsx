import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  BookOpen,
  School,
  Bot,
  Video,
  MessageCircle,
  FileText,
  ShoppingBag,
  Briefcase,
  Users,
  Shield,
  GraduationCap,
  Building2,
  Wrench,
  Radio,
  Upload,
  Music,
  Clapperboard,
  LayoutDashboard,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import NotificationBell from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import { usesPageHeader } from "@/components/layout/ShellNavSlots";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import { useSchoolMembership } from "@/hooks/useSchoolMembership";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";
import { useUnreadMessagesCount } from "@/components/MessagesNotificationBadge";
import { useLearnerAccount } from "@/hooks/useLearnerAccount";
import { useCoursesEnabled, useFeatureAllowsPath } from "@/hooks/usePlatformFeatures";

import somaLogo from "@/assets/soma-logo-new.png";

type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  requiresAuth?: boolean;
};

export const AppSidebar = () => {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const unreadCount = useUnreadMessagesCount(!collapsed);
  const { isAdmin, isExamBoard } = useUserRole();
  const { isLearner, isTeacher, hasOwnedSchool, dashboardPath, canAccessMySchools, accountType } = useSchoolMembership();
  const { enabled: coursesEnabled } = useCoursesEnabled();
  const allowsPath = useFeatureAllowsPath();
  const { requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();
  const { canUpload } = useLearnerAccount();


  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isProvider, setIsProvider] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async (knownUserId?: string) => {
      const userId = knownUserId ?? (await supabase.auth.getSession()).data.session?.user?.id;
      if (!active) return;
      setIsAuthenticated(!!userId);
      if (userId) {
        const providerResult = await (supabase as any)
          .from("service_providers")
          .select("id")
          .eq("owner_id", userId)
          .limit(1)
          .maybeSingle();
        if (active) {
          setIsProvider(!!providerResult.data);
        }
      } else {
        setIsProvider(false);
      }
    };
    void check();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => void check(session?.user?.id), 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const primary: NavItem[] = [
    { to: "/", label: "Home", icon: Home },
    { to: "/library", label: "Library", icon: BookOpen },
    ...(coursesEnabled ? [{ to: "/courses", label: "Courses", icon: GraduationCap } as NavItem] : []),
    { to: "/schools", label: "Schools", icon: School },
    { to: "/ai-tutor", label: "AI Tutor", icon: Bot, requiresAuth: true },
    { to: "/videos", label: "Videos", icon: Video },
    { to: "/anthems", label: "Anthems", icon: Music },
    { to: "/messages", label: "Chats", icon: MessageCircle, requiresAuth: true, badge: unreadCount },
    { to: "/exams", label: "Exams", icon: FileText },
    { to: "/services", label: "Services", icon: ShoppingBag },
    { to: "/jobs", label: "Jobs", icon: Briefcase },
    { to: "/job-seekers", label: "Job Seekers", icon: Users },
  ];

  const secondary: NavItem[] = [];
  // "My Schools" is the teacher/learner workspace — always visible for those
  // roles (even before they join a school). Owners use "My School" instead.
  if (isAuthenticated && canAccessMySchools) {
    secondary.push({ to: "/my-schools", label: "My Schools", icon: School });
  }

  if (dashboardPath && (isLearner || isTeacher)) {
    secondary.push({ to: dashboardPath, label: "My Dashboard", icon: LayoutDashboard });
  }
  if (accountType === "creator") {
    secondary.push({ to: "/creator", label: "Creator Dashboard", icon: LayoutDashboard });
  }
  if (isExamBoard) secondary.push({ to: "/exam-board", label: "Exam Board", icon: GraduationCap });
  if (hasOwnedSchool) secondary.push({ to: "/school-dashboard", label: "My School", icon: Building2 });
  if (isProvider) secondary.push({ to: "/provider-dashboard", label: "Provider", icon: Wrench });
  if (isAdmin) secondary.push({ to: "/admin", label: "Admin Panel", icon: Shield });

  const visiblePrimary = primary.filter((i) => (!i.requiresAuth || isAuthenticated) && allowsPath(i.to));

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = location.pathname === item.to;
    return (
      <SidebarMenuItem key={item.to}>
        <SidebarMenuButton
          asChild
          tooltip={item.label}
          className={cn(
            "transition-colors",
            active && "bg-sidebar-accent text-sidebar-accent-foreground font-semibold",
          )}
        >
          <NavLink to={item.to} end={item.to === "/"}>
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
            {!collapsed && item.badge && item.badge > 0 ? (
              <Badge variant="destructive" className="ml-auto h-5 min-w-[20px] px-1 text-[10px]">
                {item.badge > 99 ? "99+" : item.badge}
              </Badge>
            ) : null}
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <>
    {approvalDialog}
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className={cn("py-1.5", collapsed ? "items-center gap-1 px-1" : "flex-row items-center justify-between gap-1 px-3")}>
        <button
          onClick={() => navigate("/")}
          className={cn("flex min-w-0 items-center gap-2 rounded-lg py-1 hover:bg-sidebar-accent transition-colors", collapsed ? "px-1" : "px-2")}
        >
          <img src={somaLogo} alt="SOMA" className="h-7 w-7 rounded-md object-contain" />
          {!collapsed && (
            <div className="flex flex-col items-start leading-tight">
              <span className="text-sm font-bold text-sidebar-foreground">SOMA</span>
              <span className="text-[10px] text-muted-foreground">Education Platform</span>
            </div>
          )}
        </button>
        {/* Hide/show sidebar — lives here now that the shell has no top bar. */}
        <SidebarTrigger className="h-8 w-8 shrink-0" />
      </SidebarHeader>

      <SidebarContent className="gap-0">
        {/* Quick actions */}
        {isAuthenticated && (
          <SidebarGroup className="py-0.5">
            {!collapsed && <SidebarGroupLabel className="h-6">Quick Actions</SidebarGroupLabel>}
            <SidebarGroupContent className="space-y-1 px-2">
              <Button
                onClick={() => { if (requireApproval()) navigate("/go-live"); }}
                className={cn(
                  "h-8 w-full bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-sm",
                  collapsed && "px-0",
                )}
                size={collapsed ? "icon" : "default"}
                title="Go Live"
              >
                <Radio className="h-4 w-4" />
                {!collapsed && <span>Go Live</span>}
              </Button>
              {canUpload && (
              <Button

                onClick={() => { if (requireApproval()) navigate("/library?upload=1"); }}
                variant="secondary"
                className={cn("h-8 w-full", collapsed && "px-0")}
                size={collapsed ? "icon" : "default"}
                title="Upload"
              >
                <Upload className="h-4 w-4" />
                {!collapsed && <span>Upload</span>}
              </Button>
              )}

            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup className="py-0.5">
          {!collapsed && <SidebarGroupLabel className="h-6">Explore</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">{visiblePrimary.map(renderItem)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {secondary.length > 0 && (
          <SidebarGroup className="py-0.5">
            {!collapsed && <SidebarGroupLabel className="h-6">Workspaces</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu className="gap-0">{secondary.filter((i) => allowsPath(i.to)).map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-1.5">
        {/* Pages with their own header already show the bell and profile. */}
        {isAuthenticated && !usesPageHeader(location.pathname) && (
          <div className={cn("flex items-center gap-1", collapsed ? "flex-col" : "justify-between px-1")}>
            <UserMenu />
            <NotificationBell />
          </div>
        )}
        {isAuthenticated && allowsPath("/studio") && (
          <SidebarMenu>
            {renderItem({ to: "/studio", label: "SOMA KONNECT Studio", icon: Clapperboard })}
          </SidebarMenu>
        )}
        {!isAuthenticated && (
          <Button onClick={() => navigate("/auth")} className="w-full" size="sm">
            {collapsed ? "→" : "Sign in"}
          </Button>
        )}
      </SidebarFooter>
    </Sidebar>
    </>
  );
};

export default AppSidebar;
