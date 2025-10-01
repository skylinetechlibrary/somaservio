import { Button } from "@/components/ui/button";
import { ArrowRight, Briefcase, Video, User } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import somaLogo from "@/assets/soma-logo-new.png";
const Index = () => {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-primary to-secondary flex flex-col items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        {isAuthenticated ? (
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link to="/profile">
                <User className="mr-2 h-4 w-4" />
                Profile
              </Link>
            </Button>
          </div>
        ) : (
          <Button asChild variant="outline">
            <Link to="/auth">Login / Sign Up</Link>
          </Button>
        )}
      </div>

      <div className="text-center space-y-8 max-w-4xl">
        <div className="flex justify-center mb-8">
          <div className="bg-white p-4 rounded-full shadow-2xl">
            <img src={somaLogo} alt="SOMA Logo" className="h-24 w-24 object-contain" />
          </div>
        </div>
        
        <h1 className="text-4xl md:text-6xl font-bold text-white animate-fade-in">
          Welcome to SOMA Educational Library
        </h1>
        
        <p className="text-xl md:text-2xl text-white/90 animate-fade-in">
          Access resources, find teaching jobs, and watch educational videos
        </p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
          <Button
            asChild
            size="lg"
            className="bg-white text-black hover:bg-white/90 shadow-xl"
          >
            <Link to="/library">
              Explore Library
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
          </Button>
          
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="shadow-xl"
          >
            <Link to="/jobs">
              <Briefcase className="mr-2 h-5 w-5" />
              Jobs Board
            </Link>
          </Button>
          
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="shadow-xl"
          >
            <Link to="/videos">
              <Video className="mr-2 h-5 w-5" />
              Video Lessons
            </Link>
          </Button>

          {isAuthenticated && (
            <Button
              asChild
              size="lg"
              variant="outline"
              className="shadow-xl"
            >
              <Link to="/profile">
                <User className="mr-2 h-5 w-5" />
                My Profile
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
export default Index;