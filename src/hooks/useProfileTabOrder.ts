import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { normalizeProfileTabOrder } from "@/lib/profile-content-tabs";

export function useProfileTabOrder() {
  const [order, setOrder] = useState(() => normalizeProfileTabOrder(undefined));
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (alive) setOrder(normalizeProfileTabOrder(data.user?.user_metadata?.profile_tab_order));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) setOrder(normalizeProfileTabOrder(session?.user.user_metadata?.profile_tab_order));
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);
  const saveOrder = async (next: string[]) => {
    const normalized = normalizeProfileTabOrder(next);
    const { error } = await supabase.auth.updateUser({ data: { profile_tab_order: normalized } });
    if (error) throw error;
    setOrder(normalized);
  };
  return { order, saveOrder };
}