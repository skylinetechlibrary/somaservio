import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BookOpen, Briefcase, Video, User, GraduationCap, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import NotificationBell from "@/components/NotificationBell";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
const Navigation = () => {
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    checkAuth();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkAuth();
    });
    return () => subscription.unsubscribe();
  }, []);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setIsAuthenticated(!!user);
  };

  const navItems = [{
    path: "/library",
    icon: BookOpen,
    label: "Library"
  }, {
    path: "/exams",
    icon: GraduationCap,
    label: "Exams"
  }, {
    path: "/jobs",
    icon: Briefcase,
    label: "Jobs"
  }, {
    path: "/videos",
    icon: Video,
    label: "Videos"
  }, {
    path: "/messages",
    icon: MessageCircle,
    label: "Messages",
    requiresAuth: true
  }, {
    path: "/profile",
    icon: User,
    label: "Profile"
  }];

  const filteredNavItems = navItems.filter(item => !item.requiresAuth || isAuthenticated);

  return <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border shadow-lg z-50 md:hidden">
      <div className="container mx-auto px-0.5 py-0.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center flex-1">
            {filteredNavItems.map(item => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return <Link key={item.path} to={item.path} className="flex-1">
                <Button variant={isActive ? "default" : "ghost"} size="sm" className={cn("w-full flex flex-col items-center gap-0 h-auto py-0.5 px-0.5", isActive && "bg-primary text-primary-foreground")}>
                  <Icon className="h-3.5 w-3.5" />
                  <span className="text-[9px] leading-none mt-0.5">{item.label}</span>
                </Button>
              </Link>;
            })}
          </div>
          {isAuthenticated && (
            <div className="pl-0.5 scale-75">
              <NotificationBell />
            </div>
          )}
        </div>
      </div>
    </nav>;
};
export default Navigation;