import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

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
    const body = await req.json().catch(() => ({}));
    const normalized = String(body?.email ?? "").trim().toLowerCase();
    const schoolId = String(body?.school_id ?? "");

    // Whether an address is registered is only disclosed to a signed-in
    // manager of the school sending an invitation (or a platform admin).
    // Everyone else gets 403, so addresses cannot be enumerated.
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const forbidden = () => new Response(JSON.stringify({ error: "Not allowed" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
    if (!jwt) return forbidden();
    const caller = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      getPublishableKey(),
      { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } },
    );
    const { data: callerData } = await caller.auth.getUser(jwt);
    const callerId = callerData?.user?.id;
    if (!callerId) return forbidden();
    let allowed = false;
    if (/^[0-9a-f-]{36}$/i.test(schoolId)) {
      const { data: manages } = await caller.rpc("can_manage_school", { _school_id: schoolId });
      allowed = manages === true;
    }
    if (!allowed) {
      const { data: isAdmin } = await caller.rpc("has_role", { _user_id: callerId, _role: "admin" });
      allowed = isAdmin === true;
    }
    if (!allowed) return forbidden();

    if (!normalized || !EMAIL_RE.test(normalized)) {
      return new Response(
        JSON.stringify({ valid: false, exists: false, reason: "invalid_email", email: normalized }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      getSecretKey(),
      { auth: { persistSession: false } },
    );

    let exists = false;

    // Auth users lookup (paged scan on the normalized address)
    for (let page = 1; page <= 20 && !exists; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      const users = data?.users ?? [];
      const match = users.find((u) => (u.email ?? "").trim().toLowerCase() === normalized);
      if (match) exists = true;
      if (users.length < 200) break;
    }

    // Profiles fallback
    if (!exists) {
      const { data } = await admin
        .from("profiles")
        .select("id")
        .ilike("email", normalized)
        .maybeSingle();
      if (data) exists = true;
    }

    return new Response(
      JSON.stringify({ valid: true, exists, email: normalized }),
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
