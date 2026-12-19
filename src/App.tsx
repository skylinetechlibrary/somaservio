import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/components/ThemeProvider";
import ProtectedRoute from "@/components/ProtectedRoute";
import FeatureGate from "@/components/features/FeatureGate";
import { PlatformFeaturesProvider } from "@/hooks/usePlatformFeatures";
import { supabase } from "@/integrations/supabase/client";
import RouteTracker from "@/components/RouteTracker";
import NavigationLifecycle from '@/components/NavigationLifecycle';
import SessionExpiryWatcher from "@/components/auth/SessionExpiryWatcher";
import ProfileSetupGate from "@/components/auth/ProfileSetupGate";
import CountryAccessGate from "@/components/auth/CountryAccessGate";
import RoutePreloader from "@/components/RoutePreloader";
import AppShell from "@/components/layout/AppShell";
import NotificationBell from "@/components/NotificationBell";
import LoadingScreen from "@/components/LoadingScreen";

// Eager-loaded lightweight routes (instant nav, small bundles)
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Terms from "./pages/Terms";
import ShareRedirect from "./pages/ShareRedirect";
import Privacy from "./pages/Privacy";
import VerifyEmail from "./pages/VerifyEmail";
import Profile from "./pages/Profile";
import Jobs from "./pages/Jobs";
import JobSeekers from "./pages/JobSeekers";
import JobSeekerProfile from "./pages/JobSeekerProfile";
import JobSeekerPublicProfile from "./pages/JobSeekerPublicProfile";
import MyApplications from "./pages/MyApplications";
import SavedJobs from "./pages/SavedJobs";
import EmployerDashboard from "./pages/EmployerDashboard";
import ExamBoardRegister from "./pages/ExamBoardRegister";
import Messages from "./pages/Messages";
import UserProfile from "./pages/UserProfile";
import NotFound from "./pages/NotFound";
import Schools from "./pages/Schools";
import SchoolProfile from "./pages/SchoolProfile";
import Services from "./pages/Services";
import ServiceProfile from "./pages/ServiceProfile";
import ServiceDetail from "./pages/ServiceDetail";
import Onboarding from "./pages/Onboarding";
import ResetPassword from "./pages/ResetPassword";
import RegisterSchool from "./pages/RegisterSchool";
import AcceptInvitation from "./pages/AcceptInvitation";
import MySchools from "./pages/MySchools";

// Heavy / rarely-visited routes — code-split for faster first paint
// Retry dynamic imports — handles stale chunk hashes after a redeploy
// by force-reloading once instead of crashing the route.
const lazyWithRetry = <T extends { default: any }>(factory: () => Promise<T>) =>
  lazy(async () => {
    const reloadKey = `lovable_chunk_reload_${factory.toString().slice(0, 60)}`;
    try {
      return await factory();
    } catch (err: any) {
      const msg = String(err?.message || "");
      const isChunkErr =
        msg.includes("Failed to fetch dynamically imported module") ||
        msg.includes("Importing a module script failed") ||
        msg.includes("error loading dynamically imported module");
      if (isChunkErr && typeof window !== "undefined" && !sessionStorage.getItem(reloadKey)) {
        sessionStorage.setItem(reloadKey, "1");
        window.location.reload();
        // Return an empty component while the reload happens
        return { default: (() => null) as any } as T;
      }
      throw err;
    }
  });

const Library = lazyWithRetry(() => import("./pages/Library"));
const Courses = lazyWithRetry(() => import("./pages/Courses"));
const CourseDetail = lazyWithRetry(() => import("./pages/CourseDetail"));
const CourseLearn = lazyWithRetry(() => import("./pages/CourseLearn"));
const CourseManager = lazyWithRetry(() => import("./pages/courses/CourseManager"));
const MyLearning = lazyWithRetry(() => import("./pages/courses/MyLearning"));
const Videos = lazyWithRetry(() => import("./pages/Videos"));
const AITutor = lazyWithRetry(() => import("./pages/AITutor"));
const LiveNow = lazyWithRetry(() => import("./pages/LiveNow"));
const GoLive = lazyWithRetry(() => import("./pages/GoLive"));
const HostLive = lazyWithRetry(() => import("./pages/HostLive"));
const JoinLive = lazyWithRetry(() => import("./pages/JoinLive"));
const Exams = lazyWithRetry(() => import("./pages/Exams"));
const ExamBoardDashboard = lazyWithRetry(() => import("./pages/ExamBoardDashboard"));
const AdminDashboard = lazyWithRetry(() => import("./pages/AdminDashboard"));
const SchoolOwnerDashboard = lazyWithRetry(() => import("./pages/SchoolOwnerDashboard"));
const TeacherLayout = lazyWithRetry(() => import("./pages/teacher/TeacherLayout"));
const TeacherDashboard = lazyWithRetry(() => import("./pages/teacher/TeacherDashboard"));
const TeacherClasses = lazyWithRetry(() => import("./pages/teacher/TeacherClasses"));
const TeacherLearners = lazyWithRetry(() => import("./pages/teacher/TeacherLearners"));
const TeacherAssignments = lazyWithRetry(() => import("./pages/teacher/TeacherAssignments"));
const TeacherResources = lazyWithRetry(() => import("./pages/teacher/TeacherResources"));
const TeacherLiveLessons = lazyWithRetry(() => import("./pages/teacher/TeacherLiveLessons"));
const TeacherVideos = lazyWithRetry(() => import("./pages/teacher/TeacherVideos"));
const TeacherExams = lazyWithRetry(() => import("./pages/teacher/TeacherExams"));
const TeacherAnalytics = lazyWithRetry(() => import("./pages/teacher/TeacherAnalytics"));
const TeacherCalendar = lazyWithRetry(() => import("./pages/teacher/TeacherCalendar"));
const TeacherNotifications = lazyWithRetry(() => import("./pages/teacher/TeacherNotifications"));
const TeacherCourses = lazyWithRetry(() => import("./pages/teacher/TeacherCourses"));
const TeacherMessages = lazyWithRetry(() => import("./pages/teacher/TeacherMessages"));
const ProviderDashboard = lazyWithRetry(() => import("./pages/ProviderDashboard"));
const LearnerLayout = lazyWithRetry(() => import("./pages/learner/LearnerLayout"));
const LearnerDashboard = lazyWithRetry(() => import("./pages/learner/LearnerDashboard"));
const LearnerResources = lazyWithRetry(() => import("./pages/learner/LearnerResources"));
const LearnerLiveLessons = lazyWithRetry(() => import("./pages/learner/LearnerLiveLessons"));
const LearnerVideoLessons = lazyWithRetry(() => import("./pages/learner/LearnerVideoLessons"));
const LearnerAssignments = lazyWithRetry(() => import("./pages/learner/LearnerAssignments"));
const LearnerCompetitions = lazyWithRetry(() => import("./pages/learner/LearnerCompetitions"));
const LearnerAchievements = lazyWithRetry(() => import("./pages/learner/LearnerAchievements"));
const LearnerDownloads = lazyWithRetry(() => import("./pages/learner/LearnerDownloads"));
const LearnerBookmarks = lazyWithRetry(() => import("./pages/learner/LearnerBookmarks"));
const LearnerActivity = lazyWithRetry(() => import("./pages/learner/LearnerActivity"));
const LearnerSettings = lazyWithRetry(() => import("./pages/learner/LearnerSettings"));

const Anthems = lazyWithRetry(() => import("./pages/Anthems"));
const CreatorLayout = lazyWithRetry(() => import("./pages/creator/CreatorLayout"));
const CreatorDashboard = lazyWithRetry(() => import("./pages/creator/CreatorDashboard"));
const CreatorActivity = lazyWithRetry(() => import("./pages/creator/CreatorActivity"));
const CreatorCalendar = lazyWithRetry(() => import("./pages/creator/CreatorCalendar"));
const CreatorAchievements = lazyWithRetry(() => import("./pages/creator/CreatorAchievements"));
const CreatorOpportunities = lazyWithRetry(() => import("./pages/creator/CreatorOpportunities"));
const CreatorCourses = lazyWithRetry(() => import("./pages/creator/CreatorCourses"));
const StudioLayout = lazyWithRetry(() => import("./pages/studio/StudioLayout"));
const StudioDashboard = lazyWithRetry(() => import("./pages/studio/StudioDashboard"));

const StudioVideos = lazyWithRetry(() => import("./pages/studio/StudioVideos"));
const StudioVideoUpload = lazyWithRetry(() => import("./pages/studio/StudioVideoUpload"));
const StudioResources = lazyWithRetry(() => import("./pages/studio/StudioResources"));
const StudioLive = lazyWithRetry(() => import("./pages/studio/StudioLive"));
const StudioAnalytics = lazyWithRetry(() => import("./pages/studio/StudioAnalytics"));
const StudioAudience = lazyWithRetry(() => import("./pages/studio/StudioAudience"));
const StudioComments = lazyWithRetry(() => import("./pages/studio/StudioComments"));
const StudioMonetization = lazyWithRetry(() => import("./pages/studio/StudioMonetization"));
const StudioCopyright = lazyWithRetry(() => import("./pages/studio/StudioCopyright"));
const StudioSettings = lazyWithRetry(() => import("./pages/studio/StudioSettings"));
const StudioSchoolTeachers = lazyWithRetry(() => import("./pages/studio/StudioSchoolTeachers"));
const StudioSchoolClasses = lazyWithRetry(() => import("./pages/studio/StudioSchoolClasses"));
const StudioSchoolSubjects = lazyWithRetry(() => import("./pages/studio/StudioSchoolSubjects"));
const StudioAnnouncements = lazyWithRetry(() => import("./pages/studio/StudioAnnouncements"));
const StudioOrders = lazyWithRetry(() => import("./pages/studio/StudioOrders"));


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15 * 60 * 1000, // 15m — pages feel instant on revisit
      gcTime: 24 * 60 * 60 * 1000, // 24h — keep in memory + persisted store
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: (failureCount, error: any) => {
        if (error?.code === 'PGRST303' || error?.message?.includes('JWT')) {
          supabase.auth.refreshSession();
          return failureCount < 2;
        }
        return failureCount < 3;
      },
    },
  },
});

// Persist React Query cache so refresh restores data instantly
const persister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  key: 'soma_rq_cache_v1',
  throttleTime: 1000,
});

// Branded loading fallback — shows the SOMA KONNECT logo
const RouteFallback = () => <LoadingScreen />;

const App = () => (
  <PersistQueryClientProvider
    client={queryClient}
    persistOptions={{
      persister,
      maxAge: 24 * 60 * 60 * 1000, // 24h
      buster: 'v1',
    }}
  >
    <PlatformFeaturesProvider>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} forcedTheme="light">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <NavigationLifecycle>
          <RouteTracker />
          <SessionExpiryWatcher />
          <ProfileSetupGate />
          <CountryAccessGate />
          <RoutePreloader />
          <AppShell>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/s/:type/:id" element={<ShareRedirect />} />
              <Route path="/library" element={<FeatureGate feature="library" name="Library"><Library /></FeatureGate>} />
              <Route path="/courses" element={<FeatureGate feature="courses" name="Courses"><Courses /></FeatureGate>} />
              <Route path="/courses/manage" element={<FeatureGate feature="courses" name="Courses"><ProtectedRoute><CourseManager /></ProtectedRoute></FeatureGate>} />
              <Route path="/my-learning" element={<FeatureGate feature="courses" name="Courses"><ProtectedRoute><MyLearning /></ProtectedRoute></FeatureGate>} />
              <Route path="/courses/:courseId" element={<FeatureGate feature="courses" name="Courses"><CourseDetail /></FeatureGate>} />
              <Route path="/courses/:courseId/learn" element={<FeatureGate feature="courses" name="Courses"><ProtectedRoute><CourseLearn /></ProtectedRoute></FeatureGate>} />
             <Route path="/auth" element={<Auth />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
             <Route path="/verify-email" element={<VerifyEmail />} />

             <Route path="/register-school" element={<RegisterSchool />} />
              <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/jobs" element={<FeatureGate feature="jobs" name="Jobs"><Jobs /></FeatureGate>} />
              <Route path="/job-seekers" element={<FeatureGate feature="job_seekers" name="Job Seekers"><JobSeekers /></FeatureGate>} />
              <Route path="/job-seeker/:userId" element={<FeatureGate feature="job_seekers" name="Job Seekers"><JobSeekerPublicProfile /></FeatureGate>} />
              <Route path="/job-seeker-profile" element={<FeatureGate feature="job_seekers" name="Job Seekers"><ProtectedRoute><JobSeekerProfile /></ProtectedRoute></FeatureGate>} />
              <Route path="/my-applications" element={<FeatureGate feature="jobs" name="Jobs"><ProtectedRoute><MyApplications /></ProtectedRoute></FeatureGate>} />
              <Route path="/saved-jobs" element={<FeatureGate feature="jobs" name="Jobs"><ProtectedRoute><SavedJobs /></ProtectedRoute></FeatureGate>} />
              <Route path="/employer-dashboard" element={<ProtectedRoute><EmployerDashboard /></ProtectedRoute>} />
              <Route path="/videos" element={<FeatureGate feature="videos" name="Videos"><Videos /></FeatureGate>} />
              <Route path="/exams" element={<FeatureGate feature="exams" name="Exams"><Exams /></FeatureGate>} />
              <Route path="/exam-board-register" element={<ExamBoardRegister />} />
              <Route path="/exam-board" element={<ProtectedRoute requiredRole="exam_board" redirectTo="/"><ExamBoardDashboard /></ProtectedRoute>} />
              <Route path="/exam-board-dashboard" element={<ProtectedRoute requiredRole="exam_board" redirectTo="/"><ExamBoardDashboard /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute requiredRole="admin" redirectTo="/"><AdminDashboard /></ProtectedRoute>} />
              <Route path="/admin-dashboard" element={<ProtectedRoute requiredRole="admin" redirectTo="/"><AdminDashboard /></ProtectedRoute>} />
              <Route path="/messages" element={<FeatureGate feature="messages" name="Chats"><ProtectedRoute><Messages /></ProtectedRoute></FeatureGate>} />
              <Route path="/profile/:userId" element={<UserProfile />} />
              <Route path="/live-now" element={<FeatureGate feature="live" name="Live lessons"><LiveNow /></FeatureGate>} />
              <Route path="/go-live" element={<FeatureGate feature="live" name="Live lessons"><ProtectedRoute><GoLive /></ProtectedRoute></FeatureGate>} />
              <Route path="/host-live/:sessionId" element={<FeatureGate feature="live" name="Live lessons"><ProtectedRoute><HostLive /></ProtectedRoute></FeatureGate>} />
              <Route path="/join-live/:sessionId" element={<FeatureGate feature="live" name="Live lessons"><JoinLive /></FeatureGate>} />
              <Route path="/ai-tutor" element={<FeatureGate feature="ai_tutor" name="AI Tutor"><ProtectedRoute><AITutor /></ProtectedRoute></FeatureGate>} />
              <Route path="/schools" element={<FeatureGate feature="schools" name="Schools"><Schools /></FeatureGate>} />
              <Route path="/schools/:slug" element={<FeatureGate feature="schools" name="Schools"><SchoolProfile /></FeatureGate>} />
              <Route path="/school-dashboard" element={<ProtectedRoute><SchoolOwnerDashboard /></ProtectedRoute>} />
              <Route path="/school-owner" element={<ProtectedRoute><SchoolOwnerDashboard /></ProtectedRoute>} />
              <Route path="/invite/:token" element={<AcceptInvitation />} />
              <Route path="/invite" element={<AcceptInvitation />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/my-schools" element={<FeatureGate feature="schools" name="Schools"><ProtectedRoute><MySchools /></ProtectedRoute></FeatureGate>} />
              <Route path="/teacher-dashboard" element={<ProtectedRoute><TeacherLayout /></ProtectedRoute>}>
                <Route index element={<TeacherDashboard />} />
                <Route path="classes" element={<TeacherClasses />} />
                <Route path="learners" element={<TeacherLearners />} />
                <Route path="assignments" element={<TeacherAssignments />} />
                <Route path="resources" element={<TeacherResources />} />
                <Route path="live-lessons" element={<TeacherLiveLessons />} />
                <Route path="videos" element={<TeacherVideos />} />
                <Route path="exams" element={<TeacherExams />} />
                <Route path="analytics" element={<TeacherAnalytics />} />
                <Route path="calendar" element={<TeacherCalendar />} />
                <Route path="notifications" element={<TeacherNotifications />} />
                <Route path="courses" element={<TeacherCourses />} />
                <Route path="messages" element={<TeacherMessages />} />
                <Route path="live/:sessionId" element={<FeatureGate feature="live" name="Live lessons"><HostLive /></FeatureGate>} />
              </Route>
              <Route path="/services" element={<FeatureGate feature="services" name="Services"><Services /></FeatureGate>} />
              <Route path="/services/:slug" element={<FeatureGate feature="services" name="Services"><ServiceProfile /></FeatureGate>} />
              <Route path="/services/product/:productId" element={<FeatureGate feature="services" name="Services"><ServiceDetail /></FeatureGate>} />
              <Route path="/provider-dashboard" element={<ProtectedRoute><ProviderDashboard /></ProtectedRoute>} />
              <Route path="/school-access" element={<Navigate to="/auth" replace />} />
              <Route path="/learner-login" element={<Navigate to="/auth" replace />} />
              <Route path="/learner-portal" element={<ProtectedRoute><LearnerLayout /></ProtectedRoute>}>
                <Route index element={<LearnerDashboard />} />
                <Route path="resources" element={<LearnerResources />} />
                <Route path="live-lessons" element={<LearnerLiveLessons />} />
                <Route path="video-lessons" element={<LearnerVideoLessons />} />
                <Route path="assignments" element={<LearnerAssignments />} />
                <Route path="competitions" element={<LearnerCompetitions />} />
                <Route path="achievements" element={<LearnerAchievements />} />
                <Route path="downloads" element={<LearnerDownloads />} />
                <Route path="bookmarks" element={<LearnerBookmarks />} />
                <Route path="activity" element={<LearnerActivity />} />
                <Route path="settings" element={<LearnerSettings />} />
              </Route>

              <Route path="/creator" element={<ProtectedRoute><CreatorLayout /></ProtectedRoute>}>
                <Route index element={<CreatorDashboard />} />
                <Route path="activity" element={<CreatorActivity />} />
                <Route path="calendar" element={<CreatorCalendar />} />
                <Route path="achievements" element={<CreatorAchievements />} />
                <Route path="opportunities" element={<CreatorOpportunities />} />
                {/* Studio tools rendered inside the creator shell so the
                    creator sidebar stays static while navigating. */}
                <Route path="videos" element={<StudioVideos />} />
                <Route path="videos/upload" element={<StudioVideoUpload />} />
                <Route path="resources" element={<StudioResources />} />
                <Route path="live" element={<StudioLive />} />
                <Route path="courses" element={<FeatureGate feature="courses" name="Courses"><CreatorCourses /></FeatureGate>} />
                <Route path="audience" element={<Navigate to="/creator" replace />} />
                <Route path="comments" element={<StudioComments />} />
                <Route path="analytics" element={<Navigate to="/creator" replace />} />
                <Route path="monetization" element={<StudioMonetization />} />
                <Route path="settings" element={<StudioSettings />} />
              </Route>

              <Route path="/anthems" element={<FeatureGate feature="anthems" name="Anthems"><Anthems /></FeatureGate>} />
              <Route path="/studio" element={<ProtectedRoute><StudioLayout /></ProtectedRoute>}>
                <Route index element={<StudioDashboard />} />
                <Route path="notifications" element={<NotificationBell display="page" />} />
                <Route path="content" element={<Navigate to="/studio/videos" replace />} />
                <Route path="videos" element={<StudioVideos />} />
                <Route path="videos/upload" element={<StudioVideoUpload />} />
                <Route path="resources" element={<StudioResources />} />
                <Route path="live" element={<StudioLive />} />
                <Route path="analytics" element={<StudioAnalytics />} />
                <Route path="audience" element={<StudioAudience />} />
                <Route path="comments" element={<StudioComments />} />
                <Route path="monetization" element={<StudioMonetization />} />
                <Route path="copyright" element={<StudioCopyright />} />
                <Route path="settings" element={<StudioSettings />} />
                <Route path="school/teachers" element={<StudioSchoolTeachers />} />
                <Route path="school/classes" element={<StudioSchoolClasses />} />
                <Route path="school/subjects" element={<StudioSchoolSubjects />} />
                <Route path="announcements" element={<StudioAnnouncements />} />
                <Route path="orders" element={<StudioOrders />} />

              </Route>
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </AppShell>
          </NavigationLifecycle>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
    </PlatformFeaturesProvider>
  </PersistQueryClientProvider>
);

export default App;
