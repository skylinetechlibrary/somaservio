import { useNavigationState } from '@/hooks/useNavigationState';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, LayoutDashboard, School, Users, FileText, ImageIcon, BookOpen, Plus, ClipboardList, GraduationCap, UserCog, Layers, FolderOpen, FileQuestion, Settings, ChevronLeft, ShieldCheck, Activity, Shield, Video } from 'lucide-react';
import Navigation from '@/components/Navigation';
import { ShellSidebarToggle, ShellHeaderActions } from '@/components/layout/ShellNavSlots';
import { useMySchools } from '@/hooks/useMySchools';
import { useSchoolOwnerStatus } from '@/hooks/useSchoolOwnerStatus';
import { supabase } from '@/integrations/supabase/client';
import { SchoolOverviewTab } from '@/components/school-owner/SchoolOverviewTab';
import { SchoolDetailsTab } from '@/components/school-owner/SchoolDetailsTab';
import { SchoolAdminTab } from '@/components/school-owner/SchoolAdminTab';
import { SchoolUpdatesTab } from '@/components/school-owner/SchoolUpdatesTab';
import { SchoolMediaTab } from '@/components/school-owner/SchoolMediaTab';
import { SchoolAcademicsTab } from '@/components/school-owner/SchoolAcademicsTab';
import { SchoolApplicationsTab } from '@/components/school-owner/SchoolApplicationsTab';
import { SchoolClassesTab } from '@/components/school-owner/SchoolClassesTab';
import { SchoolLearnersTab } from '@/components/school-owner/SchoolLearnersTab';
import { SchoolTeachersTab } from '@/components/school-owner/SchoolTeachersTab';
import { SchoolResourcesTab } from '@/components/school-owner/SchoolResourcesTab';
import { SchoolVideosTab } from '@/components/school-owner/SchoolVideosTab';
import { SchoolCoursesTab } from '@/components/school-owner/SchoolCoursesTab';
import { SchoolQuizzesTab } from '@/components/school-owner/SchoolQuizzesTab';
import { SchoolSettingsTab } from '@/components/school-owner/SchoolSettingsTab';
import { SchoolAdministratorsTab } from '@/components/school-owner/SchoolAdministratorsTab';
import { SchoolActivityTab } from '@/components/school-owner/SchoolActivityTab';
import { SchoolDisciplineTab } from '@/components/school-owner/SchoolDisciplineTab';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { useCoursesEnabled } from '@/hooks/usePlatformFeatures';

const DASHBOARD_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'details', label: 'Details', icon: School },
  { id: 'admin', label: 'Team', icon: Users },
  { id: 'classes', label: 'Classes & Subjects', icon: Layers },
  { id: 'learners', label: 'Learners', icon: GraduationCap },
  { id: 'teachers', label: 'Teachers', icon: UserCog },
  { id: 'updates', label: 'Updates', icon: FileText },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'applications', label: 'Applications', icon: ClipboardList },
  { id: 'resources', label: 'Resources', icon: FolderOpen },
  { id: 'videos', label: 'Videos', icon: Video },
  { id: 'courses', label: 'Courses', icon: GraduationCap },
  { id: 'quizzes', label: 'Exams', icon: FileQuestion },
  { id: 'academics', label: 'Academics', icon: BookOpen },
  { id: 'administrators', label: 'Administrators', icon: ShieldCheck },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'discipline', label: 'Discipline', icon: Shield },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const;

const SchoolOwnerDashboard = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useNavigationState<string | null>("pages/SchoolOwnerDashboard.tsx.activeTab", isMobile ? null : 'overview');
  const [autoOpenAddResource, setAutoOpenAddResource] = useState(false);
  const [activityFocus, setActivityFocus] = useState<{ userId: string; name: string } | null>(null);
  const [selectedSchoolId, setSelectedSchoolId] = useNavigationState<string | null>("pages/SchoolOwnerDashboard.tsx.selectedSchoolId", null);
  
  
  const { schools: allSchools, loading: schoolsLoading, refetch } = useMySchools();
  const { enabled: coursesEnabled } = useCoursesEnabled();
  const ownerStatus = useSchoolOwnerStatus();

  // Backend-verified access: authenticated + owner/admin membership + active
  // membership + school.status = approved (public.can_manage_school).
  const [authorizedIds, setAuthorizedIds] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;
    if (schoolsLoading) return;
    const verify = async () => {
      const candidates = allSchools.filter((s: any) => s.status === 'approved');
      if (candidates.length === 0) {
        if (active) setAuthorizedIds([]);
        return;
      }
      const results = await Promise.all(
        candidates.map(async (s: any) => {
          const { data } = await supabase.rpc('can_manage_school' as any, { _school_id: s.id });
          return data === true ? s.id : null;
        })
      );
      if (active) setAuthorizedIds(results.filter(Boolean) as string[]);
    };
    void verify();
    return () => { active = false; };
  }, [allSchools, schoolsLoading]);

  const schools = authorizedIds ? allSchools.filter((s) => authorizedIds.includes(s.id)) : [];
  const loading = schoolsLoading || authorizedIds === null;


  useEffect(() => {
    if (loading || schools.length > 0) return;

    const teacherContextRaw = localStorage.getItem('teacher_session_context');
    if (!teacherContextRaw) return;

    let teacherContext: { teacher?: { user_id?: string | null } } | null = null;

    try {
      teacherContext = JSON.parse(teacherContextRaw);
    } catch {
      localStorage.removeItem('teacher_session_context');
      localStorage.removeItem('teacher_active_school');
      return;
    }

    const redirectTeacher = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && teacherContext?.teacher?.user_id === user.id) {
        navigate('/teacher-dashboard', { replace: true });
      }
    };

    void redirectTeacher();
  }, [loading, schools.length, navigate]);
  
  const selectedSchool = selectedSchoolId 
    ? schools.find(s => s.id === selectedSchoolId) 
    : schools[0];

  const schoolCategory = selectedSchool?.category || 'mixed';

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-background border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ShellSidebarToggle />
              <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <Skeleton className="h-6 w-40" />
            </div>
            <div className="flex items-center gap-2">
              <ShellHeaderActions />
            </div>
          </div>
        </header>
        <div className="container mx-auto px-4 py-6">
          <Skeleton className="h-10 w-full mb-4" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Navigation />
      </div>
    );
  }

  if (schools.length === 0) {
    // Owner has submitted a school but it's still pending/rejected.
    const pending = ownerStatus.pendingSchool;
    if (pending) {
      const isRejected = pending.status === 'rejected';
      return (
        <div className="min-h-screen bg-background pb-20 md:pb-0">
          <header className="sticky top-0 z-20 bg-background border-b border-border">
            <div className="container mx-auto px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShellSidebarToggle />
                <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <h1 className="text-lg font-bold">My School</h1>
              </div>
              <div className="flex items-center gap-2">
                <ShellHeaderActions />
              </div>
            </div>
          </header>
          <div className="container mx-auto px-4 py-16 flex flex-col items-center justify-center text-center max-w-lg">
            <div className={cn(
              "h-16 w-16 rounded-full flex items-center justify-center mb-4",
              isRejected ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-600"
            )}>
              <School className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-semibold mb-2">
              {isRejected ? 'Your school application was not approved' : 'Your school is under review'}
            </h2>
            <p className="text-muted-foreground mb-6">
              {isRejected
                ? `"${pending.name}" was reviewed and could not be approved at this time.`
                : `Your school information for "${pending.name}" is currently under review. Please wait for approval before accessing your School Dashboard.`}
            </p>
            {isRejected && (pending as any).rejection_reason && (
              <div className="w-full mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-left">
                <p className="text-xs font-semibold text-destructive mb-1">Reason from the review team</p>
                <p className="text-sm text-foreground">{(pending as any).rejection_reason}</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground mb-6">
              In the meantime you can continue using SOMA KONNECT as a normal user. Uploads will unlock once your school is approved.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => navigate('/library')}>Browse Library</Button>
              <Button onClick={() => refetch()}>Refresh Status</Button>
            </div>
          </div>
          <Navigation />
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-background border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ShellSidebarToggle />
              <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <h1 className="text-lg font-bold">My School</h1>
            </div>
            <div className="flex items-center gap-2">
              <ShellHeaderActions />
            </div>
          </div>
        </header>
        <div className="container mx-auto px-4 py-12 flex flex-col items-center justify-center text-center max-w-lg">
          <School className="h-16 w-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">No School Linked</h2>
          <p className="text-muted-foreground mb-6">
            Your account isn't linked to a school yet. Schools are registered during signup — please contact support if you believe this is an error.
          </p>
          <Button variant="outline" onClick={() => navigate('/')}>Back to Home</Button>
        </div>
        <Navigation />
      </div>
    );
  }

  const renderTabContent = () => {
    if (!selectedSchool || !activeTab) return null;
    
    switch (activeTab) {
      case 'overview': return <SchoolOverviewTab school={selectedSchool} onUploadResource={() => { setAutoOpenAddResource(true); setActiveTab('resources'); }} />;
      case 'details': return <SchoolDetailsTab school={selectedSchool} onUpdate={refetch} />;
      case 'admin': return <SchoolAdminTab schoolId={selectedSchool.id} />;
      case 'classes': return <SchoolClassesTab schoolId={selectedSchool.id} schoolCategory={schoolCategory} />;
      case 'learners': return (
        <SchoolLearnersTab
          schoolId={selectedSchool.id}
          schoolCode={selectedSchool.school_code || selectedSchool.slug?.toUpperCase().replace(/-/g, '').slice(0, 6) || 'SCH'}
          schoolCategory={schoolCategory}
          school={selectedSchool as any}
          onViewActivity={(userId, name) => { setActivityFocus({ userId, name }); setActiveTab('activity'); }}
        />
      );
      case 'teachers': return (
        <SchoolTeachersTab
          schoolId={selectedSchool.id}
          schoolCategory={schoolCategory}
          onViewActivity={(userId, name) => { setActivityFocus({ userId, name }); setActiveTab('activity'); }}
        />
      );

      case 'updates': return <SchoolUpdatesTab schoolId={selectedSchool.id} />;
      case 'media': return <SchoolMediaTab schoolId={selectedSchool.id} schoolName={selectedSchool.name} />;
      case 'applications': return <SchoolApplicationsTab schoolId={selectedSchool.id} />;
      case 'resources': return <SchoolResourcesTab schoolId={selectedSchool.id} autoOpenAdd={autoOpenAddResource} />;
      case 'videos': return <SchoolVideosTab schoolId={selectedSchool.id} />;
      case 'courses': return <SchoolCoursesTab schoolId={selectedSchool.id} />;
      case 'quizzes': return <SchoolQuizzesTab schoolId={selectedSchool.id} />;
      case 'academics': return <SchoolAcademicsTab schoolId={selectedSchool.id} />;
      case 'administrators': return <SchoolAdministratorsTab schoolId={selectedSchool.id} />;
      case 'activity': return (
        <SchoolActivityTab
          schoolId={selectedSchool.id}
          focusUserId={activityFocus?.userId ?? null}
          focusName={activityFocus?.name ?? null}
          onClearFocus={() => setActivityFocus(null)}
        />
      );
      case 'discipline': return <SchoolDisciplineTab schoolId={selectedSchool.id} />;
      case 'settings': return <SchoolSettingsTab school={selectedSchool} />;
      default: return null;
    }
  };

  const visibleTabs = DASHBOARD_TABS.filter(t => coursesEnabled || t.id !== 'courses');
  const activeTabLabel = DASHBOARD_TABS.find(t => t.id === activeTab)?.label;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <ShellSidebarToggle />
            <Button variant="ghost" size="icon" onClick={() => {
              if (isMobile && activeTab) {
                setActiveTab(null);
              } else {
                navigate(-1);
              }
            }}>
              {isMobile && activeTab ? <ChevronLeft className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
            </Button>
            <h1 className="text-lg font-bold truncate">
              {isMobile && activeTab ? activeTabLabel : 'School Dashboard'}
            </h1>
            {schools.length > 1 ? (
              <select
                aria-label="Select school"
                value={selectedSchool?.id || ''}
                onChange={(e) => setSelectedSchoolId(e.target.value)}
                className="hidden lg:block min-w-0 max-w-xs flex-1 bg-background border border-border rounded-md px-3 py-1.5 text-sm"
              >
                {schools.map(school => (
                  <option key={school.id} value={school.id}>{school.name}</option>
                ))}
              </select>
            ) : (
              <span className="hidden lg:block min-w-0 truncate text-lg font-semibold" title={selectedSchool?.name}>
                {selectedSchool?.name}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-3">
            <Button size="sm" variant="outline" onClick={() => navigate(`/studio/videos/upload?returnTo=${encodeURIComponent('/school-dashboard')}`)}>
              <Plus className="h-4 w-4 mr-1" />
              Upload Video
            </Button>
            <ShellHeaderActions />
          </div>
        </div>
      </header>

      {/* School Selector if multiple schools */}
      {schools.length > 1 && (!isMobile || !activeTab) && (
        <div className="lg:hidden border-b border-border bg-muted/30">
          <div className="container mx-auto px-4 py-2">
            <select
              aria-label="Select school"
              value={selectedSchool?.id || ''}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              className="bg-background border border-border rounded-md px-3 py-1.5 text-sm w-full max-w-xs"
            >
              {schools.map(school => (
                <option key={school.id} value={school.id}>{school.name}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Mobile: Grid Menu or Content */}
      {isMobile ? (
        activeTab ? (
          <div>{renderTabContent()}</div>
        ) : (
          <div className="container mx-auto px-4 py-4">
            <div className="grid grid-cols-3 gap-3">
              {visibleTabs.map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-4 rounded-xl transition-colors",
                      "bg-card border border-border hover:border-primary/40 hover:bg-primary/5"
                    )}
                  >
                    <Icon className="h-6 w-6 text-primary" />
                    <span className="text-xs font-medium text-foreground text-center leading-tight">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )
      ) : (
        /* Desktop: Horizontal tabs */
        <div className="flex">
          <aside className="w-52 shrink-0 border-r border-border sticky top-[57px] h-[calc(100vh-57px)] overflow-y-auto bg-muted/20">
            {visibleTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "w-full flex items-center gap-2 px-4 py-2.5 text-sm transition-colors text-left",
                    isActive ? "bg-primary/10 text-primary border-r-2 border-primary font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </aside>
          <main className="flex-1 min-w-0">
            {renderTabContent()}
          </main>
        </div>
      )}




      <Navigation />
    </div>
  );
};

export default SchoolOwnerDashboard;
