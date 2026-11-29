import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { safeInternalPath } from '@/lib/navigation-state';

const ROUTE_KEY = "soma_last_route";
const REDIRECT_KEY = "soma_redirect_after_login";

const NON_RESTORABLE = ["/auth", "/login", "/verify-email", "/reset-password", "/onboarding", "/invite"];

const isRestorable = (path: string) => !NON_RESTORABLE.some((p) => path.startsWith(p));

// The address bar is authoritative on reload and Back/Forward. Never overwrite
// a real history entry with the last route recorded in another entry.

export const useRoutepersistence = () => {
  const location = useLocation();

  useEffect(() => {
    // Don't store auth routes
    if (isRestorable(location.pathname)) {
      const fullPath = location.pathname + location.search + location.hash;
      try { sessionStorage.setItem(ROUTE_KEY, fullPath); } catch {}
    }
  }, [location]);
};

export const getLastRoute = (): string | null => {
  try { return sessionStorage.getItem(ROUTE_KEY); } catch { return null; }
};

export const setRedirectAfterLogin = (path: string) => {
  const safe = safeInternalPath(path);
  if (safe) { try { localStorage.setItem(REDIRECT_KEY, safe); } catch {} }
};

export const getRedirectAfterLogin = (): string | null => {
  // `post_login_redirect` is the legacy key used by the invitation flow.
  try {
    const path = localStorage.getItem(REDIRECT_KEY) || localStorage.getItem("post_login_redirect");
    localStorage.removeItem(REDIRECT_KEY);
    localStorage.removeItem("post_login_redirect");
    return safeInternalPath(path);
  } catch { return null; }
};
