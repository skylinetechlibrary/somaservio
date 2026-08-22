import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const ROUTE_KEY = "soma_last_route";
const REDIRECT_KEY = "soma_redirect_after_login";

const NON_RESTORABLE = ["/auth", "/login", "/verify-email", "/reset-password", "/onboarding", "/invite"];

const isRestorable = (path: string) => !NON_RESTORABLE.some((p) => path.startsWith(p));

/**
 * Runs once at module load — BEFORE React/Router read the URL — so a reload that
 * dropped the user at the root silently lands back on their last page.
 * Doing it here (instead of with useNavigate) keeps the hook count of
 * `useRoutepersistence` stable.
 */
const restoreLostRoute = () => {
  try {
    const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (entry?.type !== "reload") return;
    const { pathname, search, hash } = window.location;
    if (pathname !== "/" || search || hash) return;
    const last = sessionStorage.getItem(ROUTE_KEY);
    if (!last || last === "/" || !isRestorable(last)) return;
    window.history.replaceState(window.history.state, "", last);
  } catch {
    // Ignore — restoration is best-effort.
  }
};

restoreLostRoute();

export const useRoutepersistence = () => {
  const location = useLocation();

  useEffect(() => {
    // Don't store auth routes
    if (isRestorable(location.pathname)) {
      const fullPath = location.pathname + location.search + location.hash;
      sessionStorage.setItem(ROUTE_KEY, fullPath);
    }
  }, [location]);
};

export const getLastRoute = (): string | null => {
  return sessionStorage.getItem(ROUTE_KEY);
};

export const setRedirectAfterLogin = (path: string) => {
  localStorage.setItem(REDIRECT_KEY, path);
};

export const getRedirectAfterLogin = (): string | null => {
  // `post_login_redirect` is the legacy key used by the invitation flow.
  const path =
    localStorage.getItem(REDIRECT_KEY) || localStorage.getItem("post_login_redirect");
  localStorage.removeItem(REDIRECT_KEY);
  localStorage.removeItem("post_login_redirect");
  return path;
};
