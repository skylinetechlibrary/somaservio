import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { getSecretKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * Guards the Google OAuth flow.
 *
 * Supabase creates the auth user automatically on the first Google sign-in, so the
 * only reliable "did this account already exist?" signal after the callback is how
 * old the auth user is.
 *
 *  - intent = "signup" + account already existed  -> reject (no duplicate account)
 *  - intent = "login" + account was just created -> reject without mutating it.
 *
 * The login UI performs a server-side provider lookup before redirecting to Google.
 * This callback guard is a final safety check and never deletes, links or edits users.
 */
const NEW_ACCOUNT_WINDOW_MS = 5 * 60 * 1000;

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { intent, expectedEmail } = await req.json().catch(() => ({ intent: null, expectedEmail: null }));
    if (intent !== "login" && intent !== "signup") {
      return json({ allowed: true, reason: "no_intent" });
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ allowed: true, reason: "no_token" });

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      getSecretKey(),
      { auth: { persistSession: false } },
    );

    const { data: userData, error: userError } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user) return json({ allowed: true, reason: "no_user" });

    // Only applies to the Google authentication flow.
    const providers: string[] = [
      ...(user.app_metadata?.providers ?? []),
      user.app_metadata?.provider,
    ].filter(Boolean) as string[];
    if (!providers.includes("google")) return json({ allowed: true, reason: "not_google" });

    const normalizedExpected = String(expectedEmail ?? "").trim().toLowerCase();
    const normalizedActual = String(user.email ?? "").trim().toLowerCase();
    if (normalizedExpected && normalizedExpected !== normalizedActual) {
      return json({
        allowed: false,
        reason: "account_mismatch",
        message: `Please continue with the Google account registered for ${normalizedExpected}.`,
      });
    }

    const ageMs = Date.now() - new Date(user.created_at).getTime();
    const isNewAccount = ageMs < NEW_ACCOUNT_WINDOW_MS;

    if (intent === "signup" && !isNewAccount) {
      return json({
        allowed: false,
        reason: "account_exists",
        message: "Email already exists. You can log in using your existing account.",
      });
    }

    if (intent === "login" && isNewAccount) {
      return json({
        allowed: false,
        reason: "account_not_found",
        message: "No account was found with this Google account. Please create an account first.",
      });
    }

    return json({ allowed: true });
  } catch (err) {
    console.error("google-auth-guard error", err);
    return json({ allowed: true, reason: "error" });
  }
});
