import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export const useSessionCheck = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Session error:', error);
          // Clear invalid session
          await supabase.auth.signOut();
          localStorage.removeItem('sb-ektkqvtsneldsgwuoapm-auth-token');
          toast.error('Session expired. Please log in again.');
          navigate('/auth');
          return;
        }
      } catch (e) {
        console.error('Session check failed:', e);
      }
    };

    checkSession();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') {
        console.log('Token refreshed successfully');
      }
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem('sb-ektkqvtsneldsgwuoapm-auth-token');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);
};

// Utility to handle JWT errors in API calls
export const handleSupabaseError = async (error: any) => {
  if (error?.code === 'PGRST303' || error?.message?.includes('JWT expired') || error?.message?.includes('invalid JWT')) {
    await supabase.auth.signOut();
    localStorage.removeItem('sb-ektkqvtsneldsgwuoapm-auth-token');
    window.location.href = '/auth';
    return true;
  }
  return false;
};
