import { useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, FolderOpen, Video, FileText, Radio, Users, MessagesSquare,
  BarChart3, Bell, DollarSign, CalendarDays, Trophy, Lightbulb, Settings,
  UserRound, School, Clapperboard, ChevronDown, ExternalLink, ArrowLeft, GraduationCap,
} from "lucide-react";
import somaLogo from "@/assets/soma-logo-new.png";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useCreatorProfile } from "@/hooks/useCreatorDashboard";
import { useCoursesEnabled } from "@/hooks/usePlatformFeatures";

const allContentChildren = [
  { to: "/creator/videos", label: "Videos", icon: Video },
  { to: "/creator/resources", label: "Resources", icon: FileText },
  { to: "/courses/manage", label: "Courses", icon: GraduationCap },
  { to: "/creator/live", label: "Live Lessons", icon: Radio },
];

const creatorItems = [
  { to: "/creator/audience", label: "Audience", icon: Users },
  { to: "/creator/comments", label: "Community", icon: MessagesSquare },
  { to: "/creator/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/creator/activity", label: "Activity", icon: Bell },
  { to: "/creator/monetization", label: "Earnings", icon: DollarSign },
  { to: "/creator/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/creator/achievements", label: "Achievements", icon: Trophy },
  { to: "/creator/opportunities", label: "Opportunities", icon: Lightbulb },
  { to: "/creator/settings", label: "Settings", icon: Settings },
];

const workspaceItems = [
  { to: "/profile", label: "My Profile", icon: UserRound },
  { to: "/my-schools", label: "My Schools", icon: School },
  { to: "/studio", label: "SOMA Studio", icon: Clapperboard },
];

const linkClass = (active: boolean) =>
  cn(
    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
    active ? "bg-primary text-primary-foreground font-medium" : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );

const CreatorSidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { pathname } = useLocation();
  const { data: profile } = useCreatorProfile();
  const { enabled: coursesEnabled } = useCoursesEnabled();
  const contentChildren = allContentChildren.filter((c) => coursesEnabled || c.to !== "/courses/manage");
  const [contentOpen, setContentOpen] = useState(
    allContentChildren.some((c) => pathname.startsWith(c.to)),
  );

  const fullName = `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim() || "Creator";

  return (
    <aside className="flex h-full w-64 flex-col border-r border-border/60 bg-background">
      <div className="px-4 pt-5 pb-3">
        <Link to="/creator" onClick={onNavigate} className="flex items-center gap-2">
          <img src={somaLogo} alt="SOMA KONNECT" className="h-9 w-9 rounded-lg object-contain" />
          <span className="text-base font-bold leading-tight tracking-tight">
            SOMA<span className="block text-[11px] font-medium tracking-[0.2em] text-muted-foreground">KONNECT</span>
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
        <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Creator</p>

        <NavLink to="/creator" end onClick={onNavigate} className={linkClass(pathname === "/creator")}>
          <LayoutDashboard className="h-4 w-4" /> Dashboard
        </NavLink>

        <button
          type="button"
          onClick={() => setContentOpen((o) => !o)}
          className={cn(linkClass(false), "w-full")}
        >
          <FolderOpen className="h-4 w-4" />
          <span className="flex-1 text-left">Content</span>
          <ChevronDown className={cn("h-4 w-4 transition-transform", contentOpen && "rotate-180")} />
        </button>
        {contentOpen && (
          <div className="space-y-1 pl-6">
            {contentChildren.map((c) => (
              <NavLink key={c.to} to={c.to} onClick={onNavigate} className={linkClass(pathname.startsWith(c.to))}>
                <span className="text-sm">{c.label}</span>
              </NavLink>
            ))}
          </div>
        )}

        {creatorItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className={linkClass(pathname.startsWith(to))}>
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}

        <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Workspace</p>
        {workspaceItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end onClick={onNavigate} className={linkClass(pathname === to)}>
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}

        <Link to="/" onClick={onNavigate} className={cn(linkClass(false), "mt-2")}>
          <ArrowLeft className="h-4 w-4" /> Back to SOMA KONNECT
        </Link>
      </nav>

      <div className="m-3 rounded-2xl border border-border/70 p-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={profile?.avatar_url ?? undefined} alt={fullName} />
            <AvatarFallback>{fullName.charAt(0)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{fullName}</p>
            <p className="truncate text-[11px] text-muted-foreground">Independent Creator</p>
          </div>
        </div>
        <Link
          to={profile?.id ? `/profile/${profile.id}` : "/profile"}
          onClick={onNavigate}
          className="mt-3 flex items-center justify-between rounded-lg px-1 text-xs font-medium text-primary hover:underline"
        >
          View Public Profile <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </aside>
  );
};

export default CreatorSidebar;
