import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/components/ThemeProvider";
import ProtectedRoute from "@/components/ProtectedRoute";
import { supabase } from "@/integrations/supabase/client";
import RouteTracker from "@/components/RouteTracker";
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
import EmployerDashboard from "./pages/EmployerDashboard";
import Videos from "./pages/Videos";
import ExamBoardRegister from "./pages/ExamBoardRegister";
import ExamBoardDashboard from "./pages/ExamBoardDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import Exams from "./pages/Exams";
import Messages from "./pages/Messages";
import UserProfile from "./pages/UserProfile";
import NotFound from "./pages/NotFound";
import LiveNow from "./pages/LiveNow";
import GoLive from "./pages/GoLive";
import HostLive from "./pages/HostLive";
import JoinLive from "./pages/JoinLive";
import AITutor from "./pages/AITutor";
import Schools from "./pages/Schools";
import SchoolProfile from "./pages/SchoolProfile";
import SchoolOwnerDashboard from "./pages/SchoolOwnerDashboard";
import TeacherSchoolDashboard from "./pages/TeacherSchoolDashboard";
import Services from "./pages/Services";
import ServiceProfile from "./pages/ServiceProfile";
import ServiceDetail from "./pages/ServiceDetail";
import ProviderDashboard from "./pages/ProviderDashboard";
import Onboarding from "./pages/Onboarding";
import LearnerLogin from "./pages/LearnerLogin";
import LearnerPortal from "./pages/LearnerPortal";
import SchoolAccess from "./pages/SchoolAccess";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error: any) => {
        // On JWT errors, try refreshing the token instead of logging out
        if (error?.code === 'PGRST303' || error?.message?.includes('JWT')) {
          supabase.auth.refreshSession();
          return failureCount < 2;
        }
        return failureCount < 3;
      },
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <RouteTracker />
          <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/library" element={<Library />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/profile" element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          } />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/job-seekers" element={<JobSeekers />} />
          <Route path="/job-seeker/:userId" element={<JobSeekerPublicProfile />} />
          <Route path="/job-seeker-profile" element={
            <ProtectedRoute>
              <JobSeekerProfile />
            </ProtectedRoute>
          } />
          <Route path="/my-applications" element={
            <ProtectedRoute>
              <MyApplications />
            </ProtectedRoute>
          } />
          <Route path="/saved-jobs" element={
            <ProtectedRoute>
              <SavedJobs />
            </ProtectedRoute>
          } />
          <Route path="/employer-dashboard" element={
            <ProtectedRoute>
              <EmployerDashboard />
            </ProtectedRoute>
          } />
          <Route path="/videos" element={<Videos />} />
          <Route path="/exams" element={<Exams />} />
          <Route path="/exam-board-register" element={<ExamBoardRegister />} />
          <Route path="/exam-board" element={
            <ProtectedRoute requiredRole="exam_board" redirectTo="/">
              <ExamBoardDashboard />
            </ProtectedRoute>
          } />
          <Route path="/exam-board-dashboard" element={
            <ProtectedRoute requiredRole="exam_board" redirectTo="/">
              <ExamBoardDashboard />
            </ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute requiredRole="admin" redirectTo="/">
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/admin-dashboard" element={
            <ProtectedRoute requiredRole="admin" redirectTo="/">
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/messages" element={
            <ProtectedRoute>
              <Messages />
            </ProtectedRoute>
          } />
          <Route path="/profile/:userId" element={
            <ProtectedRoute>
              <UserProfile />
            </ProtectedRoute>
          } />
          <Route path="/live-now" element={<LiveNow />} />
          <Route path="/go-live" element={
            <ProtectedRoute>
              <GoLive />
            </ProtectedRoute>
          } />
          <Route path="/host-live/:sessionId" element={
            <ProtectedRoute>
              <HostLive />
            </ProtectedRoute>
          } />
          <Route path="/join-live/:sessionId" element={<JoinLive />} />
          <Route path="/ai-tutor" element={
            <ProtectedRoute>
              <AITutor />
            </ProtectedRoute>
          } />
          <Route path="/schools" element={<Schools />} />
          <Route path="/schools/:slug" element={<SchoolProfile />} />
          <Route path="/school-dashboard" element={
            <ProtectedRoute>
              <SchoolOwnerDashboard />
            </ProtectedRoute>
          } />
          <Route path="/school-owner" element={
            <ProtectedRoute>
              <SchoolOwnerDashboard />
            </ProtectedRoute>
          } />
          <Route path="/teacher-dashboard" element={
            <ProtectedRoute>
              <TeacherSchoolDashboard />
            </ProtectedRoute>
          } />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:slug" element={<ServiceProfile />} />
          <Route path="/services/product/:productId" element={<ServiceDetail />} />
          <Route path="/provider-dashboard" element={
            <ProtectedRoute>
              <ProviderDashboard />
            </ProtectedRoute>
          } />
          <Route path="/school-access" element={<SchoolAccess />} />
          <Route path="/learner-login" element={<SchoolAccess />} />
          <Route path="/learner-portal" element={
            <ProtectedRoute>
              <LearnerPortal />
            </ProtectedRoute>
          } />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
