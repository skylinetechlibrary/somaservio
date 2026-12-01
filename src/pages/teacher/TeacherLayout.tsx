import { useNavigationState } from '@/hooks/useNavigationState';
import { useEffect, useState } from "react";
import { Outlet, useNavigate, useSearchParams, Link, useLocation } from "react-router-dom";
import { Menu, Search, MessageCircle, School, Check, ChevronsUpDown, UserRound, ArrowLeft } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import LoadingScreen from "@/components/LoadingScreen";
import NotificationBell from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import TeacherSidebar from "@/components/teacher/TeacherSidebar";
import { TeacherProvider, useTeacherContext } from "@/hooks/useTeacherContext";
import { useUnreadMessagesCount } from "@/components/MessagesNotificationBadge";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CreatorUploadProvider } from "@/components/creator/CreatorUploadProvider";
import Navigation from "@/components/Navigation";

const liveHostPath = (id: string) => `/teacher-dashboard/live/${id}`;
const TEACHER_REFRESH_KEYS = ["teacher-videos", "teacher-resources", "teacher-live", "teacher-dashboard-stats", "teacher-courses"];

const WorkspaceSwitcher = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { workspaces, workspace, activeSchoolId, setActiveSchoolId } = useTeacherContext();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-9 min-w-0 max-w-[150px] justify-between gap-2 rounded-xl px-2.5 min-[400px]:max-w-[210px]">
          <span className="flex min-w-0 items-center gap-2">
            {workspace?.school?.logo_url ? (
              <img src={workspace.school.logo_url} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <School className="h-3.5 w-3.5 text-primary" />
              </span>
            )}
            <span className="truncate text-xs font-medium">
              {activeSchoolId ? workspace?.school?.name ?? "School" : "Personal Profile"}
            </span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-1">
        <p className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Workspace</p>
        <button
          onClick={() => { setActiveSchoolId(null); onNavigate?.(); }}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
        >
          <UserRound className="h-4 w-4 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-medium">Personal Profile</span>
          {activeSchoolId === null && <Check className="h-4 w-4 text-primary" />}
        </button>
        {workspaces.map((w) => (
          <button
            key={w.school_id}
            onClick={() => { setActiveSchoolId(w.school_id); onNavigate?.(); }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{w.school?.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground capitalize">
                {w.role_title || "Teacher"}
              </span>
            </span>
            {w.school_id === activeSchoolId && <Check className="h-4 w-4 text-primary" />}
          </button>
        ))}
        <Link to="/my-schools" onClick={onNavigate} className="mt-1 block rounded-lg px-2 py-2 text-sm font-medium text-primary hover:bg-muted">
          Manage my schools
        </Link>
      </PopoverContent>
    </Popover>
  );
};

const TeacherShell = () => {
  const { loading, workspaces, fullName, workspace, activeSchoolId } = useTeacherContext();
  const { pathname } = useLocation();
  const fullBleed = pathname.startsWith("/teacher-dashboard/messages");
  // Full-screen chat and live hosting own the bottom edge (composer, live controls).
  const showBottomNav = !fullBleed && !pathname.startsWith("/teacher-dashboard/live/");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useNavigationState("pages/teacher/TeacherLayout.tsx.search", "");
  const navigate = useNavigate();
  const unread = useUnreadMessagesCount(true);

  useEffect(() => {
    if (!loading && workspaces.length === 0) {
      toast.error("No active teaching position found");
      navigate("/my-schools", { replace: true });
    }
  }, [loading, workspaces.length, navigate]);

  if (loading) return <LoadingScreen />;
  if (workspaces.length === 0) return null;

  return (
    <CreatorUploadProvider schoolId={activeSchoolId} liveHostPath={liveHostPath} refreshKeys={TEACHER_REFRESH_KEYS}>
    <div className="flex min-h-screen w-full bg-muted/30">
      <div className="sticky top-0 hidden h-screen lg:block">
        <TeacherSidebar />
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-60 p-0">
          <TeacherSidebar onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border/60 bg-background/85 px-3 backdrop-blur-xl md:px-5">
          <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate("/")} aria-label="Back to main dashboard">
            <ArrowLeft className="h-5 w-5" />
          </Button>

          <form
            className="relative hidden min-w-0 flex-1 max-w-xl md:block"
            onSubmit={(e) => { e.preventDefault(); if (search.trim()) navigate(`/library?q=${encodeURIComponent(search.trim())}`); }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resources, learners, classes, videos…"
              className="h-9 rounded-xl pl-9"
            />
          </form>

          <div className="ml-auto flex min-w-0 items-center gap-1.5">
            <WorkspaceSwitcher onNavigate={() => setOpen(false)} />
            <NotificationBell />
            {/* Phones and tablets reach Messages and their profile from the menu instead. */}
            <Button variant="ghost" size="icon" className="relative hidden lg:inline-flex" onClick={() => navigate("/teacher-dashboard/messages")} aria-label="Messages">
              <MessageCircle className="h-5 w-5" />
              {unread > 0 && (
                <Badge variant="destructive" className="absolute -right-0.5 -top-0.5 h-4 min-w-[16px] px-1 text-[10px]">
                  {unread > 99 ? "99+" : unread}
                </Badge>
              )}
            </Button>
            <div className="hidden items-center gap-2 pl-1 lg:flex">
              <div className="hidden text-right leading-tight xl:block">
                <p className="max-w-[140px] truncate text-xs font-semibold">{fullName}</p>
                <p className="text-[11px] text-muted-foreground">{workspace?.role_title || "Teacher"}</p>
              </div>
              <UserMenu />
            </div>
          </div>
        </header>

        <main className={fullBleed ? "portal-safe w-full min-w-0 flex-1" : "portal-safe mx-auto w-full min-w-0 max-w-[1500px] flex-1 p-3 pb-24 sm:p-5 sm:pb-24 lg:pb-8"}>
          <Outlet />
        </main>
      </div>
      {/* Phones and tablets keep the app-wide bottom tabs inside the portal. */}
      {showBottomNav && <Navigation showBanner={false} />}
    </div>
    </CreatorUploadProvider>
  );
};

const TeacherLayout = () => {
  const [searchParams] = useSearchParams();
  return (
    <TeacherProvider initialSchoolId={searchParams.get("school_id")}>
      <TeacherShell />
    </TeacherProvider>
  );
};

export default TeacherLayout;
