import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const useUserRole = () => {
  const [role, setRole] = useState<'admin' | 'exam_board' | 'user' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkRole();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkRole();
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkRole = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        setRole(null);
        setLoading(false);
        return;
      }

      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);

      if (roles?.some(r => r.role === 'admin')) {
        setRole('admin');
      } else if (roles?.some(r => r.role === 'exam_board')) {
        setRole('exam_board');
      } else {
        setRole('user');
      }
    } catch (error) {
      console.error("Error checking role:", error);
      setRole(null);
    } finally {
      setLoading(false);
    }
  };

  return { role, loading, isAdmin: role === 'admin', isExamBoard: role === 'exam_board', isUser: role === 'user' };
};
