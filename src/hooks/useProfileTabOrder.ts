import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { normalizeProfileTabOrder } from "@/lib/profile-content-tabs";

/**
 * Profile tab order. Without `ownerId` it is the signed-in user's own order
 * (editable). With `ownerId` it is that profile owner's chosen order, read
 * through a public lookup so every visitor sees the owner's arrangement.
 */
export function useProfileTabOrder(ownerId?: string) {
  const [order, setOrder] = useState(() => normalizeProfileTabOrder(undefined));
  useEffect(() => {
    let alive = true;
    if (ownerId) {
      setOrder(normalizeProfileTabOrder(undefined));
      (supabase as any).rpc("get_profile_tab_order", { p_user_id: ownerId }).then(({ data, error }: any) => {
        if (alive && !error) setOrder(normalizeProfileTabOrder(data ?? undefined));
      });
      return () => { alive = false; };
    }
    supabase.auth.getUser().then(({ data }) => {
      if (alive) setOrder(normalizeProfileTabOrder(data.user?.user_metadata?.profile_tab_order));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) setOrder(normalizeProfileTabOrder(session?.user.user_metadata?.profile_tab_order));
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [ownerId]);
  const saveOrder = async (next: string[]) => {
    const normalized = normalizeProfileTabOrder(next);
    const { error } = await supabase.auth.updateUser({ data: { profile_tab_order: normalized } });
    if (error) throw error;
    setOrder(normalized);
  };
  return { order, saveOrder };
}
