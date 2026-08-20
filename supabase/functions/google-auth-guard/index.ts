import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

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
 *  - intent = "login"  + account was just created -> reject AND delete the account
 *    that Google just created, so no profile / login is left behind.
 */
const NEW_ACCOUNT_WINDOW_MS = 2 * 60 * 1000;

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { intent } = await req.json().catch(() => ({ intent: null }));
    if (intent !== "login" && intent !== "signup") {
      return json({ allowed: true, reason: "no_intent" });
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ allowed: true, reason: "no_token" });

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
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

    const ageMs = Date.now() - new Date(user.created_at).getTime();

    // An account is "pre-existing" when the auth user predates this OAuth
    // callback, when Google was linked onto an account created by another
    // provider (email/password), or when a profile row already carries data.
    const hasOtherProvider = providers.some((p) => p !== "google");

    let profileExisted = false;
    const { data: profile } = await admin
      .from("profiles")
      .select("created_at, account_type, education_level")
      .eq("id", user.id)
      .maybeSingle();
    if (profile) {
      const profileAge = Date.now() - new Date(profile.created_at as string).getTime();
      profileExisted = profileAge > NEW_ACCOUNT_WINDOW_MS;
    }

    const isNewAccount = ageMs < NEW_ACCOUNT_WINDOW_MS && !hasOtherProvider && !profileExisted;

    if (intent === "signup" && !isNewAccount) {
      return json({
        allowed: false,
        reason: "account_exists",
        message: "Email already exists. Please log in to your existing account.",
      });
    }


    if (intent === "login" && isNewAccount) {
      // Safety: never remove an account that already carries data.
      const [schools, resources, videos] = await Promise.all([
        admin.from("schools").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
        admin.from("resources").select("id", { count: "exact", head: true }).eq("uploader_id", user.id),
        admin.from("videos").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);
      const hasData =
        (schools.count ?? 0) > 0 || (resources.count ?? 0) > 0 || (videos.count ?? 0) > 0;

      if (!hasData) {
        await admin.from("profiles").delete().eq("id", user.id);
        const { error: delError } = await admin.auth.admin.deleteUser(user.id);
        if (delError) console.error("google-auth-guard delete failed", delError);
      }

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
