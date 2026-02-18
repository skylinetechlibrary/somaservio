import { Link } from "react-router-dom";
import { BookOpen, Briefcase, Video, ArrowRight, GraduationCap, Bot, School, ChevronRight, Eye, Heart, Download, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import NotificationBell from "@/components/NotificationBell";
import Navigation from "@/components/Navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const quickAccessItems = [
  { path: "/library", icon: BookOpen, label: "Library", bg: "bg-amber-500/12", fg: "text-amber-500" },
  { path: "/videos", icon: Video, label: "Videos", bg: "bg-blue-500/12", fg: "text-blue-500" },
  { path: "/ai-tutor", icon: Bot, label: "AI Tutor", bg: "bg-emerald-500/12", fg: "text-emerald-500" },
  { path: "/exams", icon: GraduationCap, label: "Exams", bg: "bg-purple-500/12", fg: "text-purple-500" },
  { path: "/jobs", icon: Briefcase, label: "Jobs", bg: "bg-orange-500/12", fg: "text-orange-500" },
  { path: "/schools", icon: School, label: "Schools", bg: "bg-cyan-600/12", fg: "text-cyan-600" },
];

const Index = () => {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [trendingResources, setTrendingResources] = useState<any[]>([]);
  const [recentResources, setRecentResources] = useState<any[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAdmin, isExamBoard } = useUserRole();

  useEffect(() => {
    checkUser();
    fetchTrending();
    fetchRecent();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const currentUser = session?.user || null;
    setUser(currentUser);
    if (currentUser) {
      const { data } = await supabase
        .from("profiles")
        .select("first_name, last_name, avatar_url")
        .eq("id", currentUser.id)
        .single();
      setProfile(data);
    }
  };

  const fetchTrending = async () => {
    const { data } = await supabase
      .from("resources")
      .select("id, title, subject, thumbnail_path, like_count, preview_count, download_count")
      .eq("status", "approved")
      .order("like_count", { ascending: false })
      .limit(8);
    setTrendingResources(data || []);
  };

  const fetchRecent = async () => {
    const { data } = await supabase
      .from("resources")
      .select("id, title, subject, thumbnail_path, like_count, preview_count, download_count, source_name")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(8);
    setRecentResources(data || []);
  };

  const firstName = profile?.first_name || "Learner";
  const initials = profile ? (profile.first_name?.[0] || "") + (profile.last_name?.[0] || "") : "U";

  return (
    <div className="min-h-screen bg-background text-foreground pb-20 relative overflow-hidden">
      {/* Subtle watermark pattern */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.02]" aria-hidden>
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="edu-pattern" x="0" y="0" width="120" height="120" patternUnits="userSpaceOnUse">
              <text x="10" y="30" fontSize="20" fill="currentColor">📚</text>
              <text x="70" y="60" fontSize="16" fill="currentColor">🎓</text>
              <text x="20" y="90" fontSize="14" fill="currentColor">⚛️</text>
              <text x="80" y="110" fontSize="16" fill="currentColor">💬</text>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#edu-pattern)" />
        </svg>
      </div>

      {/* Header Bar */}
      <header className="relative z-10 flex items-center justify-between px-5 pt-4 pb-2">
        <button onClick={() => setMenuOpen(true)} className="p-2 rounded-xl hover:bg-muted transition-colors">
          <Menu className="h-5 w-5 text-foreground" />
        </button>
        <div className="flex items-center gap-3">
          {user && <NotificationBell />}
          <Link to={user ? "/profile" : "/auth"}>
            <Avatar className="h-9 w-9 border-2 border-border shadow-sm">
              <AvatarImage src={profile?.avatar_url || ""} />
              <AvatarFallback className="text-xs font-semibold bg-muted">{user ? initials : "?"}</AvatarFallback>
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

      {/* Hero Section */}
      <section className="relative z-10 px-5 pt-4 pb-6 text-center">
        <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-card border border-border shadow-sm flex items-center justify-center">
          <img src={somaLogo} alt="SOMA" className="w-11 h-11 object-contain" />
        </div>
        <h1 className="text-xl font-bold tracking-tight mb-1">
          Welcome back, {firstName} 👋
        </h1>
        <p className="text-sm text-muted-foreground mb-5">
          Continue your learning journey.
        </p>
        <Link to="/library">
          <button className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-semibold shadow-md hover:shadow-lg transition-all duration-200 active:scale-[0.97]"
            style={{ background: "var(--gradient-gold)", color: "hsl(220 20% 10%)" }}>
            Explore Library
            <ArrowRight className="h-4 w-4" />
          </button>
        </Link>
      </section>

      {/* Continue Learning Section */}
      {recentResources.length > 0 && (
        <section className="relative z-10 px-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold">Continue Learning</h2>
            <Link to="/library" className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">
              View All
            </Link>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-5 px-5 snap-x snap-mandatory scrollbar-hide">
            {recentResources.slice(0, 6).map(resource => (
              <Link key={resource.id} to="/library" className="snap-start shrink-0 w-56">
                <div className="rounded-[20px] border border-border/50 p-4 backdrop-blur-sm shadow-sm hover:shadow-md transition-all duration-200 h-full"
                  style={{ background: "var(--gradient-glass)" }}>
                  <p className="text-xs font-semibold text-accent truncate mb-1">{resource.subject || "General"}</p>
                  <p className="text-sm font-medium leading-snug line-clamp-2 mb-2">{resource.title}</p>
                  {resource.source_name && (
                    <p className="text-[11px] text-muted-foreground truncate mb-2">by {resource.source_name}</p>
                  )}
                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-0.5"><Heart className="h-3 w-3" />{resource.like_count || 0}</span>
                    <span className="flex items-center gap-0.5"><Eye className="h-3 w-3" />{resource.preview_count || 0}</span>
                    <span className="flex items-center gap-0.5"><Download className="h-3 w-3" />{resource.download_count || 0}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Quick Access Grid */}
      <section className="relative z-10 px-5 mb-6">
        <h2 className="text-base font-semibold mb-3">Quick Access</h2>
        <div className="grid grid-cols-2 gap-3">
          {quickAccessItems.map(item => {
            const Icon = item.icon;
            return (
              <Link key={item.path} to={item.path}>
                <div className="flex items-center gap-3 p-4 rounded-[20px] bg-card border border-border/50 shadow-sm hover:shadow-md active:scale-[0.98] transition-all duration-200">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", item.bg)}>
                    <Icon className={cn("h-5 w-5", item.fg)} />
                  </div>
                  <span className="text-sm font-medium flex-1">{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Trending Resources */}
      {trendingResources.length > 0 && (
        <section className="relative z-10 px-5 mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold">Trending Resources</h2>
            <Link to="/library" className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">
              View All
            </Link>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-5 px-5 snap-x snap-mandatory scrollbar-hide">
            {trendingResources.map(resource => (
              <Link key={resource.id} to="/library" className="snap-start shrink-0 w-40">
                <div className="rounded-[18px] bg-card border border-border/50 shadow-sm overflow-hidden hover:shadow-md transition-all duration-200">
                  <div className="h-20 bg-muted flex items-center justify-center">
                    {resource.thumbnail_path ? (
                      <img src={resource.thumbnail_path} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <BookOpen className="h-6 w-6 text-muted-foreground/40" />
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className="text-[11px] font-medium text-accent truncate">{resource.subject || "Resource"}</p>
                    <p className="text-xs font-medium leading-snug line-clamp-2 mt-0.5">{resource.title}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-0.5"><Heart className="h-2.5 w-2.5" />{resource.like_count || 0}</span>
                      <span className="flex items-center gap-0.5"><Download className="h-2.5 w-2.5" />{resource.download_count || 0}</span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Navigation />
    </div>
  );
};

export default Index;
