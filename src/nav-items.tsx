import Index from "./pages/Index";
import Library from "./pages/Library";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import Jobs from "./pages/Jobs";
import JobSeekers from "./pages/JobSeekers";
import JobSeekerProfile from "./pages/JobSeekerProfile";
import JobSeekerPublicProfile from "./pages/JobSeekerPublicProfile";
import MyApplications from "./pages/MyApplications";
import SavedJobs from "./pages/SavedJobs";
import Videos from "./pages/Videos";
import Messages from "./pages/Messages";
import UserProfile from "./pages/UserProfile";
import NotFound from "./pages/NotFound";
import Services from "./pages/Services";
import ServiceProfile from "./pages/ServiceProfile";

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
    title: "Job Seekers",
    to: "/job-seekers",
    page: <JobSeekers />,
  },
  {
    title: "Job Seeker Profile",
    to: "/job-seeker-profile",
    page: <JobSeekerProfile />,
  },
  {
    title: "Job Seeker Public Profile",
    to: "/job-seeker/:userId",
    page: <JobSeekerPublicProfile />,
  },
  {
    title: "My Applications",
    to: "/my-applications",
    page: <MyApplications />,
  },
  {
    title: "Saved Jobs",
    to: "/saved-jobs",
    page: <SavedJobs />,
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
    title: "Services",
    to: "/services",
    page: <Services />,
  },
  {
    title: "Service Profile",
    to: "/services/:slug",
    page: <ServiceProfile />,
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