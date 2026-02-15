import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { setRedirectAfterLogin } from "@/hooks/useRoutepersistence";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: "admin" | "exam_board" | "user";
  redirectTo?: string;
}

const ProtectedRoute = ({ children, requiredRole, redirectTo = "/" }: ProtectedRouteProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthorization();
  }, []);

  const checkAuthorization = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        // Store intended destination before redirecting to auth
        const fullPath = location.pathname + location.search + location.hash;
        setRedirectAfterLogin(fullPath);
        toast.error("Please login to access this page");
        navigate("/auth");
        return;
      }

      // If no specific role required, just authenticated is enough
      if (!requiredRole) {
        setIsAuthorized(true);
        setIsLoading(false);
        return;
      }

      // Check if user has required role
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", requiredRole)
        .maybeSingle();

      if (!roleData) {
        toast.error("You don't have permission to access this page");
        navigate(redirectTo);
        return;
      }

      setIsAuthorized(true);
    } catch (error) {
      console.error("Authorization error:", error);
      toast.error("Authorization failed");
      navigate(redirectTo);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
