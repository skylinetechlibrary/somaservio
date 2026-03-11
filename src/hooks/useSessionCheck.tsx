import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useSessionCheck = () => {
  useEffect(() => {
    // Listen for auth state changes - only log, never force logout
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') {
        console.log('Token refreshed successfully');
      }
      if (event === 'SIGNED_OUT') {
        console.log('User signed out');
      }
    });

    return () => subscription.unsubscribe();
  }, []);
};

// Utility to handle JWT errors in API calls - only for truly unrecoverable errors
export const handleSupabaseError = async (error: any) => {
  // Don't auto-logout on JWT errors - let autoRefreshToken handle it
  if (error?.message?.includes('JWT expired')) {
    console.warn('JWT expired, attempting refresh...');
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) {
      console.error('Session refresh failed:', refreshError);
    }
    return true;
  }
  return false;
};
