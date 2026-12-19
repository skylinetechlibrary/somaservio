import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Home, BookOpen, School, Bot, Video, MessageCircle, FileText, ShoppingBag,
  Briefcase, Users, Shield, GraduationCap, Building2, Wrench, Radio, Upload,
  Music, Clapperboard, LayoutDashboard, User, Settings, Bell,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import { useSchoolMembership } from "@/hooks/useSchoolMembership";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";
import { useUnreadMessagesCount } from "@/components/MessagesNotificationBadge";
import { useLearnerAccount } from "@/hooks/useLearnerAccount";
import { useCoursesEnabled, useFeatureAllowsPath, useFeatureEnabled } from "@/hooks/usePlatformFeatures";
import NotificationBell from "@/components/NotificationBell";
import somaLogo from "@/assets/soma-logo-new.png";

type Item = { to: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number };

/**
 * Mobile menu mirroring every entry of the desktop sidebar,
 * plus notifications and settings.
 */
const MobileMenu = ({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { enabled: messagesEnabled } = useFeatureEnabled("messages");
  const unreadCount = useUnreadMessagesCount(open && messagesEnabled);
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
          .from("service_providers").select("id").eq("owner_id", userId).limit(1).maybeSingle();
        if (active) setIsProvider(!!providerResult.data);
      } else setIsProvider(false);
    };
    void check();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => void check(session?.user?.id), 0);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const explore: Item[] = [
    { to: "/", label: "Home", icon: Home },
    { to: "/library", label: "Library", icon: BookOpen },
    ...(coursesEnabled ? [{ to: "/courses", label: "Courses", icon: GraduationCap } as Item] : []),
    { to: "/schools", label: "Schools", icon: School },
    ...(isAuthenticated ? [{ to: "/ai-tutor", label: "AI Tutor", icon: Bot } as Item] : []),
    { to: "/videos", label: "Videos", icon: Video },
    { to: "/anthems", label: "Anthems", icon: Music },
    ...(isAuthenticated ? [{ to: "/messages", label: "Chats", icon: MessageCircle, badge: unreadCount } as Item] : []),
    { to: "/exams", label: "Exams", icon: FileText },
    { to: "/services", label: "Services", icon: ShoppingBag },
    { to: "/jobs", label: "Jobs", icon: Briefcase },
    { to: "/job-seekers", label: "Job Seekers", icon: Users },
  ];

  const workspaces: Item[] = [];
  if (isAuthenticated && canAccessMySchools) workspaces.push({ to: "/my-schools", label: "My Schools", icon: School });
  if (dashboardPath && (isLearner || isTeacher)) workspaces.push({ to: dashboardPath, label: "My Dashboard", icon: LayoutDashboard });
  if (accountType === "creator") workspaces.push({ to: "/creator", label: "Creator Dashboard", icon: LayoutDashboard });
  if (isExamBoard) workspaces.push({ to: "/exam-board", label: "Exam Board", icon: GraduationCap });
  if (hasOwnedSchool) workspaces.push({ to: "/school-dashboard", label: "My School", icon: Building2 });
  if (isProvider) workspaces.push({ to: "/provider-dashboard", label: "Provider", icon: Wrench });
  if (isAdmin) workspaces.push({ to: "/admin", label: "Admin Panel", icon: Shield });
  if (isAuthenticated) workspaces.push({ to: "/studio", label: "SomaKonnect Studio", icon: Clapperboard });

  const settingsPath = isLearner
    ? "/learner-portal/settings"
    : accountType === "creator"
      ? "/creator/settings"
      : isAuthenticated
        ? "/studio/settings"
        : "/auth";

  const account: Item[] = isAuthenticated
    ? [
        { to: "/profile", label: "My Profile", icon: User },
        { to: settingsPath, label: "Settings", icon: Settings },
      ]
    : [{ to: "/auth", label: "Sign in", icon: User }];

  const close = () => onOpenChange(false);

  const row = (item: Item) => {
    const Icon = item.icon;
    const active = location.pathname === item.to;
    return (
      <Link key={`${item.to}-${item.label}`} to={item.to} onClick={close}>
        <div className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
          active ? "bg-accent/15 text-accent" : "hover:bg-muted text-foreground",
        )}>
          <Icon className="h-4 w-4 shrink-0" />
          <span className="flex-1">{item.label}</span>
          {item.badge && item.badge > 0 ? (
            <Badge variant="destructive" className="h-5 min-w-[20px] px-1 text-[10px]">
              {item.badge > 99 ? "99+" : item.badge}
            </Badge>
          ) : null}
        </div>
      </Link>
    );
  };

  const label = (text: string) => (
    <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{text}</p>
  );

  return (
    <>
      {approvalDialog}
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="left" className="w-80 max-w-[85vw] overflow-y-auto p-0">
          <SheetHeader className="px-4 pb-2 pt-5">
            <SheetTitle className="flex items-center gap-2 text-left">
              <img src={somaLogo} alt="SOMA KONNECT" className="h-7 w-7 rounded-md object-contain" />
              <span className="text-sm font-bold">Menu</span>
            </SheetTitle>
          </SheetHeader>

          <div className="px-3 pb-8">
            {isAuthenticated && (
              <>
                {label("Quick Actions")}
                <div className="space-y-2 px-1">
                  {allowsPath("/go-live") && <Button
                    className="h-9 w-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => { close(); if (requireApproval()) navigate("/go-live"); }}
                  >
                    <Radio className="h-4 w-4" /> Go Live
                  </Button>}
                  {canUpload && allowsPath("/library") && (
                    <Button
                      variant="secondary"
                      className="h-9 w-full"
                      onClick={() => { close(); if (requireApproval()) navigate("/library?upload=1"); }}
                    >
                      <Upload className="h-4 w-4" /> Upload
                    </Button>
                  )}
                  <div className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-muted">
                    <NotificationBell />
                    <span className="text-sm font-medium">Notifications</span>
                  </div>
                </div>
              </>
            )}

            {label("Explore")}
            <div className="space-y-0.5">{explore.filter((i) => allowsPath(i.to)).map(row)}</div>

            {workspaces.length > 0 && (
              <>
                {label("Workspaces")}
                <div className="space-y-0.5">{workspaces.filter((i) => allowsPath(i.to)).map(row)}</div>
              </>
            )}

            {label("Account")}
            <div className="space-y-0.5">{account.map(row)}</div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default MobileMenu;
