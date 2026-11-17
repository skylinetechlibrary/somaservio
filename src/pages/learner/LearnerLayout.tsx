import { useEffect, useState } from "react";
import { Outlet, useNavigate, useSearchParams } from "react-router-dom";
import { Menu, ArrowLeft } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import LoadingScreen from "@/components/LoadingScreen";
import NotificationBell from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import LearnerSidebar from "@/components/learner/LearnerSidebar";
import { LearnerProvider, useLearnerContext } from "@/hooks/useLearnerContext";
import { toast } from "sonner";
import Navigation from "@/components/Navigation";

const LearnerShell = () => {
  const { loading, enrollments } = useLearnerContext();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && enrollments.length === 0) {
      toast.error("No active learner enrollment found");
      navigate("/my-schools", { replace: true });
    }
  }, [loading, enrollments.length, navigate]);

  if (loading) return <LoadingScreen />;
  if (enrollments.length === 0) return null;

  return (
    <div className="flex min-h-screen w-full bg-muted/30">
      <div className="sticky top-0 hidden h-screen md:block">
        <LearnerSidebar />
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-60 p-0">
          <LearnerSidebar onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border/60 bg-background/85 px-3 backdrop-blur-xl md:px-6">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} aria-label="Back to main dashboard">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </div>
          <div className="min-w-0 flex-1" />
          <NotificationBell />
          <UserMenu />
        </header>

        <main className="portal-safe mx-auto w-full min-w-0 max-w-7xl flex-1 p-3 pb-24 sm:p-5 sm:pb-24 lg:pb-8">
          <Outlet />
        </main>
      </div>
      {/* Phones and tablets keep the app-wide bottom tabs inside the portal. */}
      <Navigation showBanner={false} />
    </div>
  );
};

const LearnerLayout = () => {
  const [searchParams] = useSearchParams();
  return (
    <LearnerProvider initialSchoolId={searchParams.get("school_id")}>
      <LearnerShell />
    </LearnerProvider>
  );
};

export default LearnerLayout;
