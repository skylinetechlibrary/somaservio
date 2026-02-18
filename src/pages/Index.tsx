import { Link } from "react-router-dom";
import { BookOpen, Briefcase, Video, User as UserIcon, ArrowRight, GraduationCap, Bot, School } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import { UserMenu } from "@/components/UserMenu";
import NotificationBell from "@/components/NotificationBell";
import Navigation from "@/components/Navigation";
const Index = () => {
  const [user, setUser] = useState<any>(null);
  const {
    isAdmin,
    isExamBoard
  } = useUserRole();
  useEffect(() => {
    checkUser();
  }, []);
  const checkUser = async () => {
    const {
      data: {
        session
      }
    } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };
  return <div className="min-h-screen bg-background text-foreground">
      {/* User Menu and Notification Bell in top right */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        {user && <NotificationBell />}
        <UserMenu />
      </div>

      {/* Main Content */}
      <div className="container flex-col min-h-screen flex items-center justify-start py-[41px] px-[18px] my-0 mx-0 shadow-xl pb-24">
        {/* Logo */}
        <div className="mb-4 md:mb-8">
          <div className="w-32 h-32 md:w-48 md:h-48 bg-card mx-0 flex items-center justify-center my-[4px] px-[4px] py-[14px] gap-0 border-4 md:border-8 border-border shadow-inner rounded-full">
            <img src={somaLogo} alt="SOMA" className="w-24 h-24 md:w-40 md:h-40 object-contain" />
          </div>
        </div>

        {/* Welcome Text */}
        <div className="text-center mb-6 md:mb-12 max-w-3xl">
          <h1 className="text-2xl md:text-4xl lg:text-5xl font-bold mb-3 md:mb-6">
            Welcome to SOMA Educational Library
          </h1>
          <p className="text-sm md:text-xl lg:text-2xl text-muted-foreground">
            Access resources, find teaching jobs, and watch educational videos
          </p>
        </div>

        {/* Navigation Buttons */}
        <div className="w-full max-w-2xl space-y-2 md:space-y-4">
          {isAdmin && <Link to="/admin-dashboard" className="block">
              <Button className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl bg-secondary text-secondary-foreground font-semibold shadow-elegant hover:scale-[1.02] transition-transform">
                <UserIcon className="h-4 w-4 md:h-6 md:w-6 mr-2" />
                Admin Dashboard
              </Button>
            </Link>}
          
          {isExamBoard && <Link to="/exam-board-dashboard" className="block">
              <Button className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl bg-secondary text-secondary-foreground font-semibold shadow-elegant hover:scale-[1.02] transition-transform">
                <BookOpen className="h-4 w-4 md:h-6 md:w-6 mr-2" />
                Exam Board Dashboard
              </Button>
            </Link>}
          
          <Link to="/library" className="block">
            <Button variant="secondary" size="lg" className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl shadow-elegant hover:scale-[1.02] transition-transform">
              Explore Library
              <ArrowRight className="h-4 w-4 md:h-6 md:w-6 ml-2" />
            </Button>
          </Link>

          <Link to="/exams" className="block">
            <Button className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl bg-muted text-foreground font-semibold shadow-elegant hover:scale-[1.02] transition-transform">
              <GraduationCap className="h-4 w-4 md:h-6 md:w-6 mr-2" />
              Examinations
            </Button>
          </Link>

          <Link to="/ai-tutor" className="block">
            <Button className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl bg-muted text-foreground font-semibold shadow-elegant hover:scale-[1.02] transition-transform">
              <Bot className="h-4 w-4 md:h-6 md:w-6 mr-2" />
              AI Tutor
            </Button>
          </Link>

          <Link to="/jobs" className="block">
            <Button className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl bg-secondary text-secondary-foreground font-semibold shadow-elegant hover:scale-[1.02] transition-transform">
              <Briefcase className="h-4 w-4 md:h-6 md:w-6 mr-2" />
              Jobs Board
            </Button>
          </Link>

          <Link to="/schools" className="block">
            <Button className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl bg-muted text-foreground font-semibold shadow-elegant hover:scale-[1.02] transition-transform">
              <School className="h-4 w-4 md:h-6 md:w-6 mr-2" />
              Schools
            </Button>
          </Link>

          <Link to="/videos" className="block">
            <Button className="w-full h-10 md:h-16 text-sm md:text-xl rounded-xl md:rounded-2xl bg-secondary text-secondary-foreground font-semibold shadow-elegant hover:scale-[1.02] transition-transform">
              <Video className="h-4 w-4 md:h-6 md:w-6 mr-2" />
              Video Lessons
            </Button>
          </Link>

          <Link to={user ? "/profile" : "/auth"} className="block">
            <Button variant="outline" size="lg" className="w-full h-10 md:h-16 text-sm md:text-xl shadow-elegant hover:scale-[1.02] transition-transform rounded-xl md:rounded-2xl">
              <UserIcon className="h-4 w-4 md:h-6 md:w-6 mr-2" />
              My Profile
            </Button>
          </Link>
        </div>
      </div>
      <Navigation />
    </div>;
};
export default Index;