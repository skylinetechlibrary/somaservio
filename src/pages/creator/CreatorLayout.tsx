import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { Menu, ArrowLeft, ChevronDown } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import CreatorSidebar from "@/components/creator/CreatorSidebar";
import NotificationBell from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import { useCreatorProfile } from "@/hooks/useCreatorDashboard";
import { useStudioAccess } from "@/hooks/useStudioAccess";
import { StudioChannelProvider } from "@/hooks/useStudioChannel";
import { CreatorUploadProvider } from "@/components/creator/CreatorUploadProvider";
import Navigation from "@/components/Navigation";

const CreatorLayout = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data: profile } = useCreatorProfile();
  const { channels } = useStudioAccess();
  const fullName = `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim() || "Creator";


  return (
    <StudioChannelProvider channels={channels}>
    <CreatorUploadProvider>
    <div className="flex min-h-screen w-full bg-muted/40">
      <div className="sticky top-0 hidden h-screen lg:block">
        <CreatorSidebar />
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <CreatorSidebar onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border/60 bg-background/90 px-3 backdrop-blur-xl md:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} aria-label="Back to SOMA KONNECT dashboard">
            <ArrowLeft className="h-5 w-5" />
          </Button>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-sm font-medium sm:flex">
              <span aria-hidden>🇺🇬</span> Uganda
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </div>
            <NotificationBell />
            <div className="flex items-center gap-2 rounded-xl border border-border/70 py-1 pl-1 pr-2">
              <UserMenu />
              <div className="hidden leading-tight sm:block">
                <p className="max-w-[120px] truncate text-xs font-semibold">{fullName}</p>
                <p className="text-[11px] text-muted-foreground">Creator</p>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] flex-1 p-3 pb-24 sm:p-5 sm:pb-24 lg:pb-8">
          <Outlet />
        </main>
      </div>
      {/* Phones and tablets keep the app-wide bottom tabs inside the portal. */}
      <Navigation showBanner={false} />
    </div>
    </CreatorUploadProvider>
    </StudioChannelProvider>
  );
};

export default CreatorLayout;
