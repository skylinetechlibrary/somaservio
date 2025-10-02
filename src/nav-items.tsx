import Index from "./pages/Index";
import Library from "./pages/Library";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import Jobs from "./pages/Jobs";
import Videos from "./pages/Videos";
import NotFound from "./pages/NotFound";

export const navItems = [
  {
    title: "Home",
    to: "/",
    page: <Index />,
  },
  {
    title: "Library",
    to: "/library",
    page: <Library />,
  },
  {
    title: "Auth",
    to: "/auth",
    page: <Auth />,
  },
  {
    title: "Profile",
    to: "/profile",
    page: <Profile />,
  },
  {
    title: "Jobs",
    to: "/jobs",
    page: <Jobs />,
  },
  {
    title: "Videos",
    to: "/videos",
    page: <Videos />,
  },
  {
    title: "NotFound",
    to: "*",
    page: <NotFound />,
  },
];