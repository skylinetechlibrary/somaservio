import { supabase } from "@/integrations/supabase/client";

/**
 * Sends the SOMA KONNECT invitation email directly via the server-side Resend
 * integration. Never opens an external mail client and never uses mailto:.
 */
export const sendInvitationEmail = async (token: string, email: string) => {
  const { data, error } = await supabase.functions.invoke("send-invitation-email", {
    body: { token, email },
  });
  if (error) throw new Error(error.message || "Could not send the invitation email");
  if (!data?.ok) throw new Error(String(data?.reason ?? "Could not send the invitation email"));
  return true;
};
