import { SidebarTrigger } from "@/components/ui/sidebar";
import NotificationBell from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import { cn } from "@/lib/utils";

/** Routes whose own page header replaces the AppShell desktop top bar. */
export const PAGE_HEADER_ROUTES = [
  "/admin",
  "/courses",
  "/ai-tutor",
  "/messages",
  "/exams",
  "/services",
  "/profile",
  "/jobs",
  "/job-seekers",
  "/school-dashboard",
  "/employer-dashboard",
];

export const usesPageHeader = (pathname: string) => PAGE_HEADER_ROUTES.includes(pathname);

/** Desktop-only sidebar toggle placed at the left of a page header. */
export const ShellSidebarToggle = ({ className }: { className?: string }) => (
  <SidebarTrigger className={cn("hidden lg:inline-flex h-8 w-8 shrink-0 text-current hover:bg-current/10 hover:text-current", className)} />
);

/** Desktop-only bell + profile placed at the far right of a page header. */
export const ShellHeaderActions = ({ className }: { className?: string }) => (
  <div className={cn("flex items-center gap-2 shrink-0", className)}>
    <NotificationBell />
    <UserMenu />
  </div>
);
