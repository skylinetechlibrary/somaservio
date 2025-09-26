import Index from "./pages/Index";
import Library from "./pages/Library";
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
    title: "NotFound",
    to: "*",
    page: <NotFound />,
  },
];