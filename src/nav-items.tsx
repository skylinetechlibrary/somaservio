import Index from "./pages/Index";
import Library from "./pages/Library";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import Jobs from "./pages/Jobs";
import Videos from "./pages/Videos";
import Messages from "./pages/Messages";
import UserProfile from "./pages/UserProfile";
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
    title: "Messages",
    to: "/messages",
    page: <Messages />,
  },
  {
    title: "User Profile",
    to: "/profile/:userId",
    page: <UserProfile />,
  },
  {
    title: "NotFound",
    to: "*",
    page: <NotFound />,
  },
];