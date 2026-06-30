import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useStudioAccess } from "@/hooks/useStudioAccess";
import { StudioChannelProvider } from "@/hooks/useStudioChannel";
import { StudioSidebar } from "@/components/studio/StudioSidebar";
import { StudioTopbar } from "@/components/studio/StudioTopbar";
import LoadingScreen from "@/components/LoadingScreen";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { toast } from "sonner";

export default function StudioLayout() {
  const { loading, allowed, channels } = useStudioAccess();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !allowed) {
      toast.error("Studio is for approved creators");
      navigate("/", { replace: true });
    }
  }, [loading, allowed, navigate]);

  if (loading) return <LoadingScreen />;
  if (!allowed) return null;

  return (
    <StudioChannelProvider channels={channels}>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-background to-muted/30">
        <div className="hidden md:block sticky top-0 h-screen">
          <StudioSidebar />
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="left" className="p-0 w-60">
            <StudioSidebar onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        <div className="flex-1 min-w-0 flex flex-col">
          <StudioTopbar onOpenSidebar={() => setOpen(true)} />
          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </StudioChannelProvider>
  );
}
