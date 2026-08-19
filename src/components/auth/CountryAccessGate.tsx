import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Globe2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const ALLOWED_PATHS = ["/auth", "/login", "/verify-email", "/reset-password"];

/**
 * Blocks the whole app for signed-in users whose country was deactivated by
 * SOMA Admin. Backend RLS enforces the same rule; this is the friendly message.
 */
const CountryAccessGate = () => {
  const location = useLocation();
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (alive) setBlocked(false); return; }
      const { data } = await (supabase as any).rpc("my_country_blocked");
      if (alive) setBlocked(data === true);
    })();
    return () => { alive = false; };
  }, [location.pathname]);

  if (!blocked || ALLOWED_PATHS.some((p) => location.pathname.startsWith(p))) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background p-6">
      <div className="max-w-md space-y-4 rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Globe2 className="h-7 w-7 text-muted-foreground" />
        </div>
        <h1 className="text-xl font-semibold">SOMA KONNECT is currently unavailable in your country</h1>
        <p className="text-sm text-muted-foreground">
          Please check again later. Your account, schools and uploads remain safe and will be
          available as soon as service resumes in your country.
        </p>
        <Button variant="outline" className="w-full" onClick={() => supabase.auth.signOut()}>
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </div>
  );
};

export default CountryAccessGate;
