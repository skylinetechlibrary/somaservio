import { modeLabel } from "@/lib/learner-enrollment";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, BookOpen, Radio, Clapperboard, ClipboardList, Trophy,
  Medal, Download, Bookmark, Bell, Settings, School, ChevronsUpDown, Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { useCoursesEnabled } from "@/hooks/usePlatformFeatures";
import somaLogo from "@/assets/soma-logo-new.png";

const NAV = [
  { to: "/learner-portal", end: true, label: "Dashboard", icon: LayoutDashboard },
  { to: "/learner-portal/resources", label: "Resources", icon: BookOpen },
  { to: "/my-learning", label: "My Courses", icon: Bookmark },
  { to: "/learner-portal/live-lessons", label: "Live Lessons", icon: Radio },
  { to: "/learner-portal/video-lessons", label: "Video Lessons", icon: Clapperboard },
  { to: "/learner-portal/assignments", label: "Assignments", icon: ClipboardList },
  { to: "/learner-portal/competitions", label: "Competitions", icon: Trophy },
  { to: "/learner-portal/achievements", label: "Achievements", icon: Medal },
  { to: "/learner-portal/downloads", label: "Downloads", icon: Download },
  { to: "/learner-portal/bookmarks", label: "Bookmarks", icon: Bookmark },
  { to: "/learner-portal/activity", label: "Activity", icon: Bell },
  { to: "/learner-portal/settings", label: "Settings", icon: Settings },
];

export const LearnerSidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { enrollments, enrollment, activeSchoolId, setActiveSchoolId } = useLearnerContext();
  const { enabled: coursesEnabled } = useCoursesEnabled();
  const nav = NAV.filter((i) => coursesEnabled || i.to !== "/my-learning");

  return (
    <aside className="flex h-full w-60 flex-col border-r border-border/60 bg-card">
      <div className="flex items-center gap-2 px-4 py-4">
        <img src={somaLogo} alt="SOMA KONNECT" className="h-7 w-7 rounded-md object-contain" />
        <span className="text-sm font-semibold tracking-tight">Learner Portal</span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* School switcher */}
      <div className="border-t border-border/60 p-3">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="h-auto w-full justify-between rounded-xl px-3 py-2.5">
              <span className="flex min-w-0 items-center gap-2 text-left">
                {enrollment?.school?.logo_url ? (
                  <img src={enrollment.school.logo_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <School className="h-4 w-4 text-primary" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{enrollment?.school?.name || "No school"}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {enrollment
                      ? [modeLabel(enrollment.learning_mode), enrollment.class_name, enrollment.stream].filter(Boolean).join(" • ")
                      : "Not enrolled"}
                  </span>
                </span>
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-1">
            <p className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">My schools</p>
            {enrollments.map((e) => (
              <button
                key={e.id}
                onClick={() => { setActiveSchoolId(e.school_id); onNavigate?.(); }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.school?.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {[modeLabel(e.learning_mode), e.class_name, e.stream].filter(Boolean).join(" • ")}
                  </span>
                </span>
                {e.school_id === activeSchoolId && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
            {enrollments.length === 0 && (
              <p className="px-2 py-3 text-xs text-muted-foreground">No active enrollments yet.</p>
            )}
            <NavLink to="/my-schools" onClick={onNavigate} className="mt-1 block rounded-lg px-2 py-2 text-sm font-medium text-primary hover:bg-muted">
              Switch / join school
            </NavLink>
          </PopoverContent>
        </Popover>
      </div>
    </aside>
  );
};

export default LearnerSidebar;
