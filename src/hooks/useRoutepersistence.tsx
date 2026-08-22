import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const ROUTE_KEY = "soma_last_route";
const REDIRECT_KEY = "soma_redirect_after_login";

const NON_RESTORABLE = ["/auth", "/login", "/verify-email", "/reset-password", "/onboarding", "/invite"];

const wasReload = () => {
  try {
    const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    return entry?.type === "reload" || entry?.type === "back_forward";
  } catch {
    return false;
  }
};

export const useRoutepersistence = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const restored = useRef(false);

  // Restore the page the user was on if a reload dropped them at the root.
  // (A normal reload keeps its own URL, so this only kicks in when something
  // actually lost the route.)
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (!wasReload()) return;
    if (location.pathname !== "/" || location.search || location.hash) return;
    const last = sessionStorage.getItem(ROUTE_KEY);
    if (!last || last === "/" || NON_RESTORABLE.some((p) => last.startsWith(p))) return;
    navigate(last, { replace: true });
  }, [location.pathname, location.search, location.hash, navigate]);

  useEffect(() => {
    // Don't store auth routes
    if (!NON_RESTORABLE.some((p) => location.pathname.startsWith(p))) {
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
