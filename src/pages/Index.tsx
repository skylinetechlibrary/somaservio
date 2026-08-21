import Seo from "@/components/seo/Seo";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { Link, useNavigate } from "react-router-dom";
import { BookOpen, Briefcase, Video, ArrowRight, GraduationCap, Bot, School, ChevronRight, Eye, Heart, Download, Menu, Search, FileText } from "lucide-react";
import somaLogo from "@/assets/soma-logo-new.png";
import { useCallback, useMemo } from "react";
import ResourceThumbnail from "@/components/home/ResourceThumbnail";
import TrendingSchoolsSection from "@/components/home/TrendingSchoolsSection";
import DiscoverServicesSection from "@/components/home/DiscoverServicesSection";
import RecentJobsSection from "@/components/home/RecentJobsSection";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import NotificationBell from "@/components/NotificationBell";
import Navigation from "@/components/Navigation";
import PdfThumbnail from "@/components/library/PdfThumbnail";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import PageContainer from "@/components/layout/PageContainer";
import { cn } from "@/lib/utils";
import { dedupeById, stablePrimitiveKey } from "@/lib/stability";
import { useStableAsync } from "@/hooks/useStableAsync";

const quickAccessItems = [
  { path: "/library",  icon: BookOpen,     label: "Library",  iconBg: "bg-blue-600",   iconFg: "text-primary-foreground" },
  { path: "/videos",   icon: Video,        label: "Videos",   iconBg: "bg-red-600",    iconFg: "text-primary-foreground" },
  { path: "/ai-tutor", icon: Bot,          label: "AI Tutor", iconBg: "bg-violet-600", iconFg: "text-primary-foreground" },
  { path: "/exams",    icon: GraduationCap,label: "Exams",    iconBg: "bg-green-700",  iconFg: "text-primary-foreground" },
  { path: "/jobs",     icon: Briefcase,    label: "Jobs",     iconBg: "bg-amber-800",  iconFg: "text-primary-foreground" },
  { path: "/schools",  icon: School,       label: "Schools",  iconBg: "bg-yellow-600", iconFg: "text-primary-foreground" },
];

const Index = () => {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [trendingResources, setTrendingResources] = useState<any[]>([]);
  const [recentResources, setRecentResources] = useState<any[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAdmin, isExamBoard } = useUserRole();
  const { run } = useStableAsync();
  const navigate = useNavigate();

  const checkUser = useCallback(async () => {
    await run(async (signal) => {
      const { data: { session } } = await supabase.auth.getSession();
      if (signal.aborted) return;
      const currentUser = session?.user || null;
      setUser(currentUser);
      if (currentUser) {
        const { data } = await supabase
          .from("profiles")
          .select("first_name, last_name, avatar_url, account_type")
          .eq("id", currentUser.id)
          .abortSignal(signal)
          .single();
        setProfile(data);
        // Independent creators land on the Creator Dashboard once per session
        if ((data as any)?.account_type === "creator" && !sessionStorage.getItem("soma_creator_redirected")) {
          sessionStorage.setItem("soma_creator_redirected", "1");
          navigate("/creator", { replace: true });
        }
      }
    }, { key: "home:user", cancelPrevious: true });
  }, [run, navigate]);

  const loadResources = useCallback(async () => {
    await run(async (signal) => {
      // Run trending + recent in parallel
      const [trendingRes, recentRes] = await Promise.all([
        supabase
          .from("resources")
          .select("id, title, subject, thumbnail_path, like_count, preview_count, download_count, resource_type, file_path, file_type")
          .eq("status", "approved")
          .order("like_count", { ascending: false })
          .limit(8)
          .abortSignal(signal),
        supabase
          .from("resources")
          .select("id, title, subject, thumbnail_path, like_count, preview_count, download_count, source_name, resource_type, class_level, file_path, file_type")
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(6)
          .abortSignal(signal),
      ]);
      setTrendingResources(dedupeById(trendingRes.data || []));
      setRecentResources(dedupeById(recentRes.data || []));
    }, { key: "home:resources", cancelPrevious: true }).finally(() => {
      setResourcesLoading(false);
    });
  }, [run]);

  useEffect(() => {
    // Fire user + resources in parallel — render UI immediately
    checkUser();
    loadResources();
  }, [checkUser, loadResources]);

  const firstName = profile?.first_name || "Learner";
  const initials = profile ? (profile.first_name?.[0] || "") + (profile.last_name?.[0] || "") : "?";

  return (
    <div className="min-h-screen bg-background text-foreground pb-24 relative overflow-hidden">
      <Seo title="Educational Library, Video Lessons & Schools in Uganda" description="SOMA KONNECT connects schools, teachers and learners with curriculum-aligned resources, video lessons, live classes and jobs." path="/" jsonLd={[organizationJsonLd(), websiteJsonLd()]} />
      {/* Watermark background pattern */}
      <div className="absolute inset-0 pointer-events-none select-none opacity-[0.04]" aria-hidden>
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="edu-pattern" x="0" y="0" width="160" height="160" patternUnits="userSpaceOnUse">
              <text x="10" y="40" fontSize="28" fill="currentColor">📚</text>
              <text x="90" y="80" fontSize="22" fill="currentColor">🎓</text>
              <text x="20" y="120" fontSize="20" fill="currentColor">⚛️</text>
              <text x="110" y="150" fontSize="22" fill="currentColor">💬</text>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#edu-pattern)" />
        </svg>
      </div>

      {/* ── HEADER ── */}
      <header className="relative z-10 flex items-center justify-between px-4 pt-4 pb-2 lg:hidden">
        {/* Hamburger */}
        <button
          onClick={() => setMenuOpen(true)}
          className="p-2 rounded-xl hover:bg-muted transition-colors"
        >
          <Menu className="h-5 w-5 text-foreground" />
        </button>

        {/* Centered SOMA logo */}
        <div className="absolute left-1/2 -translate-x-1/2 top-3">
          <div className="w-14 h-14 rounded-full border-2 border-border shadow-md overflow-hidden bg-card flex items-center justify-center">
            <img src={somaLogo} alt="SOMA" className="w-12 h-12 object-contain" />
          </div>
        </div>

        {/* Right: bell + avatar */}
        <div className="flex items-center gap-2">
          {user && <NotificationBell className="lg:hidden" />}
          <Link to={user ? "/profile" : "/auth"}>
            <Avatar className="h-9 w-9 border-2 border-border shadow-sm">
              <AvatarImage src={profile?.avatar_url || ""} />
              <AvatarFallback className="text-xs font-semibold bg-muted">{initials}</AvatarFallback>
            </Avatar>
          </Link>
        </div>
      </header>

      {/* Hamburger Menu */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="p-5 pb-3">
            <SheetTitle className="text-left">Menu</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-1 px-3 pb-4">
            {isAdmin && (
              <Link to="/admin-dashboard" onClick={() => setMenuOpen(false)}>
                <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted transition-colors text-sm font-medium">
                  <GraduationCap className="h-4 w-4" /> Admin Dashboard
                </div>
              </Link>
            )}
            {isExamBoard && (
              <Link to="/exam-board-dashboard" onClick={() => setMenuOpen(false)}>
                <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted transition-colors text-sm font-medium">
                  <BookOpen className="h-4 w-4" /> Exam Board
                </div>
              </Link>
            )}
            {quickAccessItems.map(item => {
              const Icon = item.icon;
              return (
                <Link key={item.path} to={item.path} onClick={() => setMenuOpen(false)}>
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted transition-colors text-sm font-medium">
                    <Icon className="h-4 w-4" /> {item.label}
                  </div>
                </Link>
              );
            })}
            <Link to={user ? "/profile" : "/auth"} onClick={() => setMenuOpen(false)}>
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted transition-colors text-sm font-medium">
                <ArrowRight className="h-4 w-4" /> {user ? "My Profile" : "Sign In"}
              </div>
            </Link>
          </div>
        </SheetContent>
      </Sheet>

      <PageContainer size="xl">
      {/* ── HERO SECTION ── */}
      <section className="relative z-10 px-5 pt-10 pb-6 text-center lg:pt-16 lg:pb-10">
        <h1 className="text-2xl lg:text-4xl font-bold tracking-tight mb-1">
          Welcome back, {firstName} 👋
        </h1>
        <p className="text-sm lg:text-base text-muted-foreground mb-6 lg:mb-8">
          Continue your learning journey.
        </p>
        <Link to="/library">
          <button
            className="inline-flex items-center gap-2 px-8 py-3.5 lg:px-10 lg:py-4 rounded-full text-sm lg:text-base font-semibold shadow-lg hover:shadow-xl transition-all duration-200 active:scale-[0.97]"
            style={{ background: "var(--gradient-gold)", color: "hsl(220 20% 10%)" }}
          >
            <Search className="h-4 w-4" />
            Explore Library
          </button>
        </Link>
      </section>

      {/* ── CONTINUE LEARNING ── */}
      {resourcesLoading ? (
        <section className="relative z-10 px-4 mb-6">
          <Skeleton className="h-5 w-40 mb-3" />
          <div className="flex gap-3 overflow-hidden">
            {[1,2,3,4].map(i => <Skeleton key={stablePrimitiveKey("home-resource-skeleton", i)} className="h-44 w-40 rounded-[16px] shrink-0" />)}
          </div>
        </section>
      ) : recentResources.length > 0 && (
        <section className="relative z-10 px-4 mb-6 lg:mb-10">
          <div className="flex items-center justify-between mb-3 lg:mb-5">
            <h2 className="text-base lg:text-xl font-bold">Continue Learning</h2>
            <Link to="/library" className="flex items-center gap-0.5 text-xs lg:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              View All <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="rail-to-grid lg:grid-cols-6 flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 lg:px-0 snap-x snap-mandatory scrollbar-hide">
            {dedupeById(recentResources).slice(0, 6).map(resource => {
              const typeLabel = resource.resource_type === "past_paper" ? "Exam" : resource.resource_type === "notes" ? "Notes" : resource.resource_type === "textbook" ? "Book" : resource.resource_type || "PDF";
              return (
              <Link key={resource.id} to="/library" className="snap-start shrink-0 w-40 lg:w-auto">
                <div className="rounded-[16px] border border-border/50 overflow-hidden bg-card shadow-sm hover:shadow-md transition-all duration-200 active:scale-[0.98] card-interactive h-full">
                  <ResourceThumbnail
                    filePath={resource.file_path}
                    fileType={resource.file_type}
                    thumbnailPath={resource.thumbnail_path}
                    className="h-24 lg:h-32"
                  />
                  <div className="p-2.5 lg:p-3">
                    <p className="text-[11px] lg:text-[13px] font-semibold leading-snug line-clamp-2 mb-1">
                      {resource.title}
                      <span className="ml-1 uppercase text-[9px] font-medium bg-muted text-muted-foreground px-1 py-0.5 rounded">{typeLabel}</span>
                    </p>
                    <div className="flex items-center gap-1 mb-1.5 min-w-0">
                      <p className="text-[10px] lg:text-[11px] text-muted-foreground truncate">{resource.subject || "General"}</p>
                      {resource.source_name && (
                        <>
                          <span className="text-[10px] text-muted-foreground shrink-0">•</span>
                          <p className="text-[10px] lg:text-[11px] text-muted-foreground truncate">{resource.source_name}</p>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] lg:text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-0.5"><Heart className="h-2.5 w-2.5 text-destructive fill-destructive" />{resource.like_count || 0}</span>
                      <span className="flex items-center gap-0.5"><Eye className="h-2.5 w-2.5" />{resource.preview_count || 0}</span>
                      <span className="flex items-center gap-0.5"><Download className="h-2.5 w-2.5" />{resource.download_count || 0}</span>
                    </div>
                  </div>
                </div>
              </Link>
            )})}
          </div>
        </section>
      )}

      {/* ── QUICK ACCESS GRID ── */}
      <section className="relative z-10 px-4 mb-6 lg:mb-10">
        <h2 className="text-base lg:text-xl font-bold mb-3 lg:mb-5">Quick Access</h2>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 lg:gap-4">
          {quickAccessItems.map(item => {
            const Icon = item.icon;
            return (
              <Link key={item.path} to={item.path}>
                <div className="flex items-center gap-3 p-3.5 lg:p-4 rounded-[18px] bg-card border border-border/50 shadow-sm hover:shadow-md active:scale-[0.98] transition-all duration-200 card-interactive h-full">
                  <div className={cn("w-11 h-11 lg:w-12 lg:h-12 rounded-[14px] flex items-center justify-center shrink-0 shadow-sm", item.iconBg)}>
                    <Icon className={cn("h-5 w-5 lg:h-6 lg:w-6", item.iconFg)} />
                  </div>
                  <span className="text-sm lg:text-[15px] font-semibold flex-1">{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── TRENDING SCHOOLS ── */}
      <TrendingSchoolsSection />

      {/* ── TRENDING RESOURCES ── */}
      {trendingResources.length > 0 && (
        <section className="relative z-10 px-4 mb-6 lg:mb-10">
          <div className="flex items-center justify-between mb-3 lg:mb-5">
            <h2 className="text-base lg:text-xl font-bold">Trending Resources</h2>
            <Link to="/library" className="flex items-center gap-0.5 text-xs lg:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              View All <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="rail-to-grid lg:grid-cols-6 flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 lg:px-0 snap-x snap-mandatory scrollbar-hide">
            {dedupeById(trendingResources).map(resource => {
              const typeLabel = resource.resource_type === "past_paper" ? "Exam" : resource.resource_type === "notes" ? "Notes" : resource.resource_type === "textbook" ? "Book" : resource.resource_type || "PDF";
              return (
              <Link key={resource.id} to="/library" className="snap-start shrink-0 w-40 lg:w-auto">
                <div className="rounded-[16px] bg-card border border-border/50 shadow-sm overflow-hidden hover:shadow-md transition-all duration-200 active:scale-[0.98] card-interactive h-full">
                  <ResourceThumbnail
                    filePath={resource.file_path}
                    fileType={resource.file_type}
                    thumbnailPath={resource.thumbnail_path}
                    className="h-24 lg:h-32"
                  />
                  <div className="p-2.5 lg:p-3">
                    <p className="text-[11px] lg:text-[13px] font-medium leading-snug line-clamp-2 mb-1">
                      {resource.title}
                      <span className="ml-1 uppercase text-[9px] font-medium bg-muted text-muted-foreground px-1 py-0.5 rounded">{typeLabel}</span>
                    </p>
                    <p className="text-[10px] lg:text-[11px] text-accent font-semibold truncate">{resource.subject || "Resource"}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-[10px] lg:text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-0.5"><Heart className="h-2.5 w-2.5 text-destructive fill-destructive" />{resource.like_count || 0}</span>
                      <span className="flex items-center gap-0.5"><Download className="h-2.5 w-2.5" />{resource.download_count || 0}</span>
                    </div>
                  </div>
                </div>
              </Link>
            )})}
          </div>
        </section>
      )}

      {/* ── DISCOVER SERVICES ── */}
      <DiscoverServicesSection />

      {/* ── RECENT JOBS ── */}
      <RecentJobsSection />
      </PageContainer>

      <Navigation />
    </div>
  );
};

export default Index;
