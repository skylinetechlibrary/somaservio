import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const items = [
  { to: "/jobs", label: "Jobs" },
  { to: "/job-seekers", label: "Job Seekers" },
  { to: "/job-seeker-profile", label: "My Seek Profile" },
  { to: "/my-applications", label: "My Applications" },
  { to: "/employer-dashboard", label: "Employment" },
];

/**
 * Horizontal Jobs submenu shown in the page navigation bar on laptops (lg+).
 * Renders every Jobs sub-section on each Jobs-related page, highlighting the
 * active one so users can move between them without opening the sidebar.
 */
export default function JobsSubNav({ className }: { className?: string }) {
  const { pathname } = useLocation();
  return (
    <nav className={cn("hidden lg:flex items-center gap-1", className)} aria-label="Jobs submenu">
      {items.map(item => {
        const active =
          pathname === item.to ||
          (item.to === "/job-seekers" && pathname.startsWith("/job-seeker/")) ||
          (item.to === "/my-applications" && pathname === "/saved-jobs");
        return (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              "px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
              active
                ? "bg-white text-primary shadow-sm"
                : "text-white/90 hover:text-white hover:bg-white/10"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
