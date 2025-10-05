import { Link, useNavigate } from "react-router-dom";
import { BookOpen, Briefcase, Video, User as UserIcon, ArrowRight, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const Index = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [isExamBoard, setIsExamBoard] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
    
    if (session?.user) {
      // Check user roles
      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id);
      
      setIsExamBoard(roles?.some(r => r.role === 'exam_board') || false);
      setIsAdmin(roles?.some(r => r.role === 'admin') || false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Profile button in top right */}
      <div className="absolute top-4 right-4 z-20">
        <Link to={user ? "/profile" : "/auth"}>
          <Button variant="secondary" size="lg" className="rounded-full shadow-elegant">
            <UserIcon className="h-5 w-5 mr-2" />
            {user ? "Profile" : "Login"}
          </Button>
        </Link>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-12 flex flex-col items-center justify-center min-h-screen">
        {/* Logo */}
        <div className="mb-8">
          <div className="w-48 h-48 rounded-full bg-white flex items-center justify-center shadow-2xl">
            <img src={somaLogo} alt="SOMA" className="w-40 h-40 object-contain" />
          </div>
        </div>

        {/* Welcome Text */}
        <div className="text-center mb-12 max-w-3xl">
          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            Welcome to SOMA Educational Library
          </h1>
          <p className="text-xl md:text-2xl text-white/80">
            Access resources, find teaching jobs, and watch educational videos
          </p>
        </div>

        {/* Navigation Buttons */}
        <div className="w-full max-w-2xl space-y-4">
          {isAdmin && (
            <Link to="/admin-dashboard" className="block">
              <Button 
                className="w-full h-16 text-xl rounded-2xl bg-gradient-to-r from-red-600 to-red-700 text-white font-semibold shadow-elegant hover:scale-[1.02] transition-transform"
              >
                <UserIcon className="h-6 w-6 mr-2" />
                Admin Dashboard
              </Button>
            </Link>
          )}
          
          {isExamBoard && (
            <Link to="/exam-board-dashboard" className="block">
              <Button 
                className="w-full h-16 text-xl rounded-2xl bg-gradient-to-r from-primary to-secondary text-white font-semibold shadow-elegant hover:scale-[1.02] transition-transform"
              >
                <BookOpen className="h-6 w-6 mr-2" />
                Exam Board Dashboard
              </Button>
            </Link>
          )}
          
          <Link to="/library" className="block">
            <Button 
              variant="secondary" 
              size="lg" 
              className="w-full h-16 text-xl rounded-2xl shadow-elegant hover:scale-[1.02] transition-transform"
            >
              Explore Library
              <ArrowRight className="h-6 w-6 ml-2" />
            </Button>
          </Link>

          <Link to="/exams" className="block">
            <Button 
              className="w-full h-16 text-xl rounded-2xl bg-gradient-to-r from-accent to-red-600 text-white font-semibold shadow-elegant hover:scale-[1.02] transition-transform"
            >
              <GraduationCap className="h-6 w-6 mr-2" />
              Examinations
            </Button>
          </Link>

          <Link to="/jobs" className="block">
            <Button 
              className="w-full h-16 text-xl rounded-2xl bg-[#D4AF37] hover:bg-[#C5A028] text-black font-semibold shadow-elegant hover:scale-[1.02] transition-transform"
            >
              <Briefcase className="h-6 w-6 mr-2" />
              Jobs Board
            </Button>
          </Link>

          <Link to="/videos" className="block">
            <Button 
              className="w-full h-16 text-xl rounded-2xl bg-[#D4AF37] hover:bg-[#C5A028] text-black font-semibold shadow-elegant hover:scale-[1.02] transition-transform"
            >
              <Video className="h-6 w-6 mr-2" />
              Video Lessons
            </Button>
          </Link>

          <Link to={user ? "/profile" : "/auth"} className="block">
            <Button 
              variant="secondary" 
              size="lg" 
              className="w-full h-16 text-xl rounded-2xl shadow-elegant hover:scale-[1.02] transition-transform"
            >
              <UserIcon className="h-6 w-6 mr-2" />
              My Profile
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
export default Index;