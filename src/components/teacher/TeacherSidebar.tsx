import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, GraduationCap, Users, ClipboardList, BookOpen, Radio,
  Clapperboard, FileText, BarChart3, CalendarDays, MessageCircle, Bell,
  School, ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useFeatureAllowsPath } from "@/hooks/usePlatformFeatures";
import somaLogo from "@/assets/soma-logo-new.png";

const MAIN = [
  { to: "/teacher-dashboard", end: true, label: "Dashboard", icon: LayoutDashboard },
  { to: "/teacher-dashboard/classes", label: "Classes", icon: GraduationCap },
  { to: "/teacher-dashboard/learners", label: "Learners", icon: Users },
  { to: "/teacher-dashboard/assignments", label: "Assignments", icon: ClipboardList },
  { to: "/teacher-dashboard/resources", label: "Resources", icon: BookOpen },
  { to: "/teacher-dashboard/courses", label: "Courses", icon: GraduationCap },
  { to: "/teacher-dashboard/live-lessons", label: "Live Lessons", icon: Radio },
  { to: "/teacher-dashboard/videos", label: "Videos", icon: Clapperboard },
  { to: "/teacher-dashboard/exams", label: "Exams", icon: FileText },
  { to: "/teacher-dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/teacher-dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/teacher-dashboard/messages", label: "Messages", icon: MessageCircle },
  { to: "/teacher-dashboard/notifications", label: "Notifications", icon: Bell },
];

const WORKSPACES = [
  { to: "/my-schools", label: "My Schools", icon: School },
  { to: "/studio", label: "SomaKonnect Studio", icon: ExternalLink },
];

const itemClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
    isActive
      ? "bg-primary text-primary-foreground shadow-sm"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );

export const TeacherSidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const allowsPath = useFeatureAllowsPath();
  const main = MAIN.filter((item) => allowsPath(item.to));
  const workspaces = WORKSPACES.filter((item) => allowsPath(item.to));
  return (
  <aside className="flex h-full w-60 flex-col border-r border-border/60 bg-card">
    <div className="flex items-center gap-2 px-4 py-4">
      <img src={somaLogo} alt="SOMA KONNECT" className="h-7 w-7 rounded-md object-contain" />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-semibold tracking-tight">SOMA</p>
        <p className="truncate text-[11px] text-muted-foreground">Teacher Workspace</p>
      </div>
    </div>

    <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
      <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Main menu</p>
      {main.map((item) => (
        <NavLink key={item.to} to={item.to} end={(item as any).end} onClick={onNavigate} className={itemClass}>
          <item.icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </NavLink>
      ))}

      <p className="px-3 pb-1 pt-4 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Workspaces</p>
      {workspaces.map((item) => (
        <NavLink key={item.to} to={item.to} onClick={onNavigate} className={itemClass}>
          <item.icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  </aside>
  );
};

export default TeacherSidebar;
