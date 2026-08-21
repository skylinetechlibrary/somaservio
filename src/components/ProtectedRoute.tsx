import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { setRedirectAfterLogin } from "@/hooks/useRoutepersistence";
import Seo from "@/components/seo/Seo";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: "admin" | "exam_board" | "user";
  redirectTo?: string;
}

const ProtectedRoute = ({ children, requiredRole, redirectTo = "/" }: ProtectedRouteProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    checkAuthorization(active);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (!active) return;
        if (session?.user) {
          void checkAuthorization(active, session.user.id);
        } else {
          // Signed out (or session lost): never keep showing a protected page.
          setIsAuthorized(false);
          setIsLoading(false);
          navigate("/login", { replace: true });
        }
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [location.pathname, location.search, location.hash, requiredRole, redirectTo]);

  const checkAuthorization = async (active = true, knownUserId?: string) => {
    try {
      setIsLoading(true);
      const { data: { user }, error: userError } = knownUserId
        ? await supabase.auth.getUser()
        : await supabase.auth.getUser();
      const userId = user?.id;

      if (userError || !userId) {
        await supabase.auth.signOut({ scope: "local" });
        // Store intended destination before redirecting to auth
        const fullPath = location.pathname + location.search + location.hash;
        setRedirectAfterLogin(fullPath);
        toast.error("Please login to access this page");
        navigate("/login", { replace: true });
        return;
      }

      // Accepting an invitation is NOT authentication: an account that never
      // confirmed its email may never enter a protected page.
      if (!user.email_confirmed_at && !(user as any).confirmed_at) {
        await supabase.auth.signOut({ scope: "local" });
        setRedirectAfterLogin(location.pathname + location.search + location.hash);
        toast.error("Please confirm your email to finish registering, then log in.");
        navigate("/login", { replace: true });
        return;
      }
      // Suspended accounts are signed out immediately
      const { data: profileRow } = await supabase
        .from("profiles")
        .select("is_suspended")
        .eq("id", userId)
        .maybeSingle();

      if ((profileRow as any)?.is_suspended) {
        await supabase.auth.signOut();
        toast.error("Your account has been suspended. Please contact support.");
        navigate("/login", { replace: true });
        return;
      }


      // If no specific role required, just authenticated is enough
      if (!requiredRole) {
        if (!active) return;
        setIsAuthorized(true);
        setIsLoading(false);
        return;
      }

      // Check if user has required role
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", requiredRole)
        .maybeSingle();

      if (!roleData) {
        toast.error("You don't have permission to access this page");
        navigate(redirectTo, { replace: true });
        return;
      }

      if (!active) return;
      setIsAuthorized(true);
    } catch (error) {
      console.error("Authorization error:", error);
      toast.error("Authorization failed");
      navigate(redirectTo, { replace: true });
    } finally {
      if (active) setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return (
    <>
      {/* Authenticated surfaces must never be indexed. */}
      <Seo noindex title="Dashboard" description="Private SOMA KONNECT area." />
      {children}
    </>
  );

};

export default ProtectedRoute;
