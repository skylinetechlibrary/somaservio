import { cn } from "@/lib/utils";
import { ReactNode, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import AppSidebar from "@/components/layout/AppSidebar";
import { ShellHeaderActions, usesPageHeader } from "@/components/layout/ShellNavSlots";
import { supabase } from "@/integrations/supabase/client";
import FeatureGate from "@/components/features/FeatureGate";
import { featuresForPath } from "@/lib/platform-features";
import { usePlatformFeatures } from "@/hooks/usePlatformFeatures";

interface AppShellProps {
  children: ReactNode;
}

/**
 * AppShell
 * --------------------------------------------------------------
 * Premium desktop/tablet layout with a fixed left sidebar. There is no
 * shell top bar: the sidebar holds its own hide/show toggle. Page-owned
 * controls take priority; floating actions are omitted on crowded pages.
 *
 * Mobile (< lg): the shell collapses — bottom nav and per-page
 * headers stay untouched. The sidebar trigger is hidden so the
 * existing mobile UX (bottom tabs) is the source of truth.
 */
const AppShell = ({ children }: AppShellProps) => {
  const location = useLocation();
  const { data: features = [] } = usePlatformFeatures();
  const routeFeatures = featuresForPath(location.pathname);
  const routeName = features.find((feature) => feature.key === routeFeatures.at(-1))?.label || "This feature";
  const availableChildren = routeFeatures.length > 0
    ? <FeatureGate feature={routeFeatures} name={routeName}>{children}</FeatureGate>
    : children;
  const [user, setUser] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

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


  if (isBare) return <>{availableChildren}</>;

  const hidesFloatingActions = ["/videos", "/schools", "/studio", "/anthems", "/library"].some(
    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
  );

  return (
    <SidebarProvider defaultOpen>
      <div className="flex min-h-svh w-full bg-background lg:[--resource-preview-left:var(--sidebar-width)] lg:[&:has([data-state=collapsed])]:[--resource-preview-left:var(--sidebar-width-icon)]">
        {/* Sidebar — visible on lg+ only; on tablet/mobile we keep the
            existing bottom nav from each page. */}
        <div className="hidden lg:block">
          <AppSidebar />
        </div>

        <SidebarInset className="flex min-w-0 flex-1 flex-col">
          {/* Pages with their own header already show bell + profile; others get them top-right. */}
          {user && !usesPageHeader(location.pathname) && !hidesFloatingActions && (
            <ShellHeaderActions className={cn("hidden lg:flex fixed top-3 right-4 z-40 rounded-full border border-border bg-background/90 px-2 py-1 shadow-sm backdrop-blur", location.pathname === "/" && "gap-5")} />
          )}
          <main className="flex-1 min-w-0">{availableChildren}</main>
        </SidebarInset>
        
      </div>
    </SidebarProvider>
  );
};

export default AppShell;
