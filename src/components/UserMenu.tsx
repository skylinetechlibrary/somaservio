import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { User, LogOut, Settings, Clapperboard } from "lucide-react";
import VerifiedBadge from "./VerifiedBadge";

export const UserMenu = () => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const loadProfile = async (userId: string | undefined) => {
      if (!userId) {
        if (active) {
          setProfile(null);
          setLoading(false);
        }
        return;
      }
      try {
        const { data } = await supabase
          .from('profiles')
          .select('first_name, last_name, avatar_url, is_verified, email')
          .eq('id', userId)
          .single();
        if (active) setProfile(data);
      } catch (error) {
        console.error('Error fetching profile:', error);
      } finally {
        if (active) setLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      void loadProfile(session?.user?.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        if (active) {
          setProfile(null);
          setLoading(false);
        }
      } else {
        setTimeout(() => void loadProfile(session.user.id), 0);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    localStorage.removeItem('teacher_active_school');
    localStorage.removeItem('teacher_session_context');
    localStorage.removeItem('soma_education_level');
    localStorage.removeItem('post_login_redirect');
    setProfile(null);
    await supabase.auth.signOut();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <Button variant="ghost" size="sm" disabled>
        <User className="h-5 w-5" />
      </Button>
    );
  }

  if (!profile) {
    return (
      <Link to="/login">
        <Button variant="secondary" size="sm">
          Login
        </Button>
      </Link>
    );
  }

  const fullName = `${profile.first_name} ${profile.last_name}`.trim();
  const displayName = fullName || profile.email || "User";
  const initials = profile.first_name?.[0] + profile.last_name?.[0] || profile.email?.[0]?.toUpperCase() || "U";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={displayName}
          title={displayName}
          className="flex h-9 shrink-0 items-center justify-center px-1.5"
        >
          <Avatar className="h-8 w-8">
            <AvatarImage src={profile.avatar_url || ""} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-background border border-border z-50">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="flex min-w-0 items-center gap-1 font-medium">
              <span className="truncate">{displayName}</span>
              {profile.is_verified && <VerifiedBadge isVerified={true} className="h-4 w-4 shrink-0" />}
            </span>
            <span className="text-xs text-muted-foreground">{profile.email}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile" className="flex items-center cursor-pointer">
            <User className="mr-2 h-4 w-4" />
            My Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/studio" className="flex items-center cursor-pointer">
            <Clapperboard className="mr-2 h-4 w-4" />
            SOMA KONNECT Studio
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/profile" className="flex items-center cursor-pointer">
            <Settings className="mr-2 h-4 w-4" />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive">
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
