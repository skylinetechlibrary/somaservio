import { useCallback, useEffect, useRef, useState } from "react";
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

/**
 * Session-scoped authorization cache.
 *
 * The previous implementation re-ran a full network authorization check on
 * every auth event (including TOKEN_REFRESHED, which Supabase fires whenever
 * the tab regains focus after being minimised) and flipped `isLoading` back to
 * true while doing so. That unmounted the entire protected subtree — which
 * looked exactly like a page "refresh" and wiped every in-progress form.
 *
 * Now: the first check blocks, later checks run silently in the background and
 * only ever act when the result is a definitive "not allowed".
 */
const authCache = new Map<string, boolean>();

const ProtectedRoute = ({ children, requiredRole, redirectTo = "/" }: ProtectedRouteProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const cacheKey = requiredRole ?? "any";
  const [isAuthorized, setIsAuthorized] = useState(() => authCache.get(cacheKey) === true);
  const [isLoading, setIsLoading] = useState(() => authCache.get(cacheKey) !== true);
  const checking = useRef(false);
  // Keep the latest location without re-subscribing / re-checking on every
  // query-string or hash change (tabs, filters, pagination).
  const locationRef = useRef(location);
  locationRef.current = location;

  const checkAuthorization = useCallback(
    async (opts: { silent: boolean }) => {
      if (checking.current) return;
      checking.current = true;
      const currentPath = () => {
        const l = locationRef.current;
        return l.pathname + l.search + l.hash;
      };

      try {
        // getSession() reads the local store first — no network round-trip, so a
        // flaky connection can never bounce an authenticated user to /login.
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;

        if (!user) {
          authCache.delete(cacheKey);
          setIsAuthorized(false);
          setRedirectAfterLogin(currentPath());
          if (!opts.silent) toast.error("Please login to access this page");
          navigate("/login", { replace: true });
          return;
        }

        // Accepting an invitation is NOT authentication: an account that never
        // confirmed its email may never enter a protected page.
        if (!user.email_confirmed_at && !(user as any).confirmed_at) {
          authCache.delete(cacheKey);
          setIsAuthorized(false);
          await supabase.auth.signOut({ scope: "local" });
          setRedirectAfterLogin(currentPath());
          toast.error("Please confirm your email to finish registering, then log in.");
          navigate("/login", { replace: true });
          return;
        }

        // Suspended accounts are signed out immediately. Network errors here are
        // ignored on purpose — they must never evict a valid session.
        const { data: profileRow, error: profileError } = await supabase
          .from("profiles")
          .select("is_suspended")
          .eq("id", user.id)
          .maybeSingle();

        if (!profileError && (profileRow as any)?.is_suspended) {
          authCache.delete(cacheKey);
          setIsAuthorized(false);
          await supabase.auth.signOut();
          toast.error("Your account has been suspended. Please contact support.");
          navigate("/login", { replace: true });
          return;
        }

        if (!requiredRole) {
          authCache.set(cacheKey, true);
          setIsAuthorized(true);
          return;
        }

        const { data: roleData, error: roleError } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", requiredRole)
          .maybeSingle();

        if (roleError) {
          // Transient failure: keep whatever we already decided.
          if (!authCache.has(cacheKey)) {
            setIsAuthorized(false);
            navigate(redirectTo, { replace: true });
          }
          return;
        }

        if (!roleData) {
          authCache.delete(cacheKey);
          setIsAuthorized(false);
          toast.error("You don't have permission to access this page");
          navigate(redirectTo, { replace: true });
          return;
        }

        authCache.set(cacheKey, true);
        setIsAuthorized(true);
      } catch (error) {
        console.error("Authorization error:", error);
        // Never tear down a working page because of an unexpected exception.
        if (!authCache.has(cacheKey)) {
          setIsAuthorized(false);
          navigate(redirectTo, { replace: true });
        }
      } finally {
        checking.current = false;
        setIsLoading(false);
      }
    },
    [cacheKey, navigate, redirectTo, requiredRole],
  );

  useEffect(() => {
    void checkAuthorization({ silent: authCache.get(cacheKey) === true });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Background token maintenance must NOT re-render or re-check anything.
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION" || event === "USER_UPDATED") {
        return;
      }

      if (event === "SIGNED_OUT" || !session?.user) {
        authCache.clear();
        setIsAuthorized(false);
        setIsLoading(false);
        navigate("/login", { replace: true });
        return;
      }

      if (event === "SIGNED_IN") {
        // Re-validate silently; the page stays mounted meanwhile.
        setTimeout(() => void checkAuthorization({ silent: true }), 0);
      }
    });

    return () => subscription.unsubscribe();
  }, [checkAuthorization, cacheKey, navigate]);

  if (isLoading && !isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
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
