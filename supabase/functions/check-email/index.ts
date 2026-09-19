import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL_RE = /^[^\s@]+@[^\s@,]+\.[a-zA-Z]{2,}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email } = await req.json();
    const normalized = String(email ?? "").trim().toLowerCase();

    if (!normalized || !EMAIL_RE.test(normalized)) {
      return new Response(
        JSON.stringify({ valid: false, exists: false, reason: "invalid_email", email: normalized }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    let exists = false;
    let provider: string | null = null;

    // Auth users lookup (paged scan on the normalized address)
    for (let page = 1; page <= 20 && !exists; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      const users = data?.users ?? [];
      const match = users.find((u) => (u.email ?? "").trim().toLowerCase() === normalized);
      if (match) {
        exists = true;
        const identityProviders = (match.identities ?? [])
          .map((identity) => identity.provider)
          .filter(Boolean);
        const metadataProviders = Array.isArray(match.app_metadata?.providers)
          ? match.app_metadata.providers
          : [];
        const providers = [...new Set([...identityProviders, ...metadataProviders])];
        provider = providers.find((value) => value !== "email") ?? providers[0] ?? "email";
      }
      if (users.length < 200) break;
    }

    // Profiles fallback
    if (!exists) {
      const { data } = await admin
        .from("profiles")
        .select("id")
        .ilike("email", normalized)
        .maybeSingle();
      if (data) {
        exists = true;
        provider = "email";
      }
    }

    return new Response(
      JSON.stringify({ valid: true, exists, email: normalized, provider }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("check-email error", err);
    return new Response(
      JSON.stringify({ valid: false, exists: false, reason: "error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
