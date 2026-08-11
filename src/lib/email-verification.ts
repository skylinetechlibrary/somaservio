import { supabase } from "@/integrations/supabase/client";

const PENDING_KEY = "soma_pending_verification_email";

export const setPendingVerificationEmail = (email: string) => {
  try { localStorage.setItem(PENDING_KEY, email.trim().toLowerCase()); } catch {}
};

export const getPendingVerificationEmail = (): string => {
  try { return localStorage.getItem(PENDING_KEY) ?? ""; } catch { return ""; }
};

export const clearPendingVerificationEmail = () => {
  try { localStorage.removeItem(PENDING_KEY); } catch {}
};

/** Masks an address for display: brunog@gmail.com -> b•••••@gmail.com */
export const maskEmail = (email: string): string => {
  const [name = "", domain = ""] = email.split("@");
  if (!domain) return email;
  const visible = name.slice(0, 1);
  return `${visible}${"•".repeat(Math.max(name.length - 1, 3))}@${domain}`;
};

type VerificationResponse = {
  ok: boolean;
  verified?: boolean;
  sent?: boolean;
  reason?: string;
  retry_after?: number;
  attempts_left?: number;
};

/**
 * All verification logic lives server-side — this only relays the request.
 * The 6-digit code itself is never returned to the browser.
 */
const call = async (body: Record<string, unknown>): Promise<VerificationResponse> => {
  const { data, error } = await supabase.functions.invoke("email-verification", { body });
  if (data && typeof data === "object") return data as VerificationResponse;
  if (error) {
    const ctx = (error as any)?.context;
    if (ctx?.text) {
      try {
        return JSON.parse(await ctx.text()) as VerificationResponse;
      } catch {}
    }
    return { ok: false, reason: "network_error" };
  }
  return { ok: false, reason: "network_error" };
};

export const sendVerificationCode = (email: string) =>
  call({ action: "send", email: email.trim().toLowerCase() });

export const verifyEmailCode = (email: string, code: string) =>
  call({ action: "verify", email: email.trim().toLowerCase(), code });

export const getVerificationStatus = (email: string) =>
  call({ action: "status", email: email.trim().toLowerCase() });
