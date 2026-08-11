import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const ROUTE_KEY = "soma_last_route";
const REDIRECT_KEY = "soma_redirect_after_login";

export const useRoutepersistence = () => {
  const location = useLocation();

  useEffect(() => {
    // Don't store auth route
    if (location.pathname !== "/auth") {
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
