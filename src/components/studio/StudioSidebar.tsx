import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Video, FileText, Radio, BarChart3,
  Users, MessageSquare, DollarSign, Shield, Settings, ArrowLeft,
  GraduationCap, BookOpen, Megaphone, ShoppingBag, Bell, UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { useFeatureAllowsPath } from "@/hooks/usePlatformFeatures";

const baseItems = [
  { to: "/studio", icon: LayoutDashboard, label: "Dashboard", end: true },
  { to: "/studio/videos", icon: Video, label: "Videos" },
  { to: "/studio/resources", icon: FileText, label: "Resources" },
  { to: "/studio/live", icon: Radio, label: "Live" },
  { to: "/studio/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/studio/audience", icon: Users, label: "Audience" },
  { to: "/studio/comments", icon: MessageSquare, label: "Comments" },
];

const tailItems = [
  { to: "/studio/monetization", icon: DollarSign, label: "Monetization", locked: true },
  { to: "/studio/copyright", icon: Shield, label: "Copyright" },
  { to: "/studio/settings", icon: Settings, label: "Settings" },
  { to: "/studio/notifications", icon: Bell, label: "Notifications" },
  { to: "/profile", icon: UserRound, label: "Profile" },
];

export function StudioSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { channel } = useStudioChannel();
  const allowsPath = useFeatureAllowsPath();

  const items = [...baseItems];
  if (channel?.type === "school") {
    items.push(
      { to: "/studio/school/teachers", icon: GraduationCap, label: "Teachers" },
      { to: "/studio/school/classes", icon: BookOpen, label: "Classes" },
      { to: "/studio/school/subjects", icon: BookOpen, label: "Subjects" },
      { to: "/studio/announcements", icon: Megaphone, label: "Announcements" },
    );
  } else if (channel?.type === "exam_board") {
    items.push({ to: "/studio/orders", icon: ShoppingBag, label: "Orders" });
  } else if (channel?.type === "teacher") {
    items.push({ to: "/studio/announcements", icon: Megaphone, label: "Announcements" });
  }
  const all = [...items, ...tailItems].filter((item) => allowsPath(item.to));

  return (
    <aside className="flex h-full w-60 flex-col border-r bg-card/40 backdrop-blur">
      <div className="px-4 py-4 border-b">
        <Link to="/studio" className="flex items-center gap-2" onClick={onNavigate}>
          <div className="w-8 h-8 rounded-md bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white font-bold text-sm">S</div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">SOMA KONNECT</div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Studio</div>
          </div>
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto py-3 space-y-0.5">
        {all.map(({ to, icon: Icon, label, end, locked }: any) => {
          const active = end ? pathname === to : pathname.startsWith(to);
          return (
            <NavLink key={to} to={to} end={end} onClick={onNavigate} className={cn(
              "flex items-center gap-3 px-4 py-2 text-sm transition-colors",
              active ? "bg-primary/10 text-primary font-medium border-r-2 border-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}>
              <Icon className="h-4 w-4" />
              <span className="flex-1">{label}</span>
              {locked && <span className="text-[9px] uppercase rounded bg-muted px-1.5 py-0.5">Soon</span>}
            </NavLink>
          );
        })}
      </nav>
      <div className="p-3 border-t">
        <Button asChild variant="ghost" size="sm" className="w-full justify-start gap-2">
          <Link to="/"><ArrowLeft className="h-4 w-4" /> Back to SOMA KONNECT</Link>
        </Button>
      </div>
    </aside>
  );
}
