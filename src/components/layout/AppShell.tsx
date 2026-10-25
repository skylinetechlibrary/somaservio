import { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "@/components/layout/AppSidebar";
import NotificationBell from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";

import CommunicationBanner from "@/components/CommunicationBanner";
import { usesPageHeader } from "@/components/layout/ShellNavSlots";

interface AppShellProps {
  children: ReactNode;
}

/**
 * AppShell
 * --------------------------------------------------------------
 * Premium desktop/tablet layout with a fixed left sidebar +
 * sticky top bar (notifications, profile).
 *
 * Mobile (< lg): the shell collapses — bottom nav and per-page
 * headers stay untouched. The sidebar trigger is hidden so the
 * existing mobile UX (bottom tabs) is the source of truth.
 */
const AppShell = ({ children }: AppShellProps) => {
  const location = useLocation();

  // A few routes own their full viewport (live, auth flows). Render
  // them outside the shell to avoid double chrome.
  const bareRoutes = ["/auth", "/onboarding", "/reset-password"];
  const isBare =
    bareRoutes.includes(location.pathname) ||
    location.pathname.startsWith("/creator") ||
    location.pathname.startsWith("/learner-portal") ||
    location.pathname.startsWith("/teacher-dashboard") ||
    location.pathname.startsWith("/host-live") ||
    location.pathname.startsWith("/join-live");


  if (isBare) return <>{children}</>;

  return (
    <SidebarProvider defaultOpen>
      <div className="flex min-h-svh w-full bg-background lg:[--resource-preview-left:var(--sidebar-width)] lg:[&:has([data-state=collapsed])]:[--resource-preview-left:var(--sidebar-width-icon)]">
        {/* Sidebar — visible on lg+ only; on tablet/mobile we keep the
            existing bottom nav from each page. */}
        <div className="hidden lg:block">
          <AppSidebar />
        </div>

        <SidebarInset className="flex min-w-0 flex-1 flex-col">
          {/* Desktop top bar */}
          <header className={`sticky top-0 z-30 hidden ${usesPageHeader(location.pathname) ? "" : "lg:flex"} h-14 items-center justify-between border-b border-border/60 bg-background/80 px-4 backdrop-blur-xl`}>
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-8 w-8" />
            </div>
            <div className="flex-1 flex justify-center px-4 min-w-0">
              <CommunicationBanner variant="desktop" />
            </div>
            <div className="flex items-center gap-2">
              <NotificationBell />
              <UserMenu />
            </div>
          </header>

          <main className="flex-1 min-w-0">{children}</main>
        </SidebarInset>
        
      </div>
    </SidebarProvider>
  );
};

export default AppShell;
