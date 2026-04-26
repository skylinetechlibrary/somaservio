import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const useUserRole = () => {
  const [role, setRole] = useState<'admin' | 'exam_board' | 'user' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    checkRole(active);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (active) checkRole(active, session?.user?.id);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const checkRole = async (active = true, knownUserId?: string) => {
    try {
      const userId = knownUserId ?? (await supabase.auth.getSession()).data.session?.user?.id;
      
      if (!userId) {
        if (!active) return;
        setRole(null);
        setLoading(false);
        return;
      }

      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);

      if (!active) return;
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
