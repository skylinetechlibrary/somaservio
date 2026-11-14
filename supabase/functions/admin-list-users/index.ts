import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getSecretKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/**
 * Admin listing of every account state:
 * invited (no auth user yet) · registration_incomplete · email_confirmation_pending
 * · active · suspended · rejected.
 *
 * Profiles alone hide accounts that exist only in auth.users or only as a
 * pending invitation, which is why incomplete invitees never showed up.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = getSecretKey();
    if (!supabaseUrl || !serviceRoleKey) return json({ error: "Internal server error" }, 500);

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const token = authHeader.replace("Bearer ", "").trim();

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: caller, error: callerErr } = await admin.auth.getUser(token);
    if (callerErr || !caller?.user) return json({ error: "Unauthorized" }, 401);

    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: caller.user.id,
      _role: "admin",
    });
    if (!isAdmin) return json({ error: "Forbidden" }, 403);

    // 1. Auth users (source of truth for authentication state).
    type AuthRow = {
      id: string;
      email: string | null;
      email_confirmed_at: string | null;
      last_sign_in_at: string | null;
      created_at: string;
    };
    const authUsers: AuthRow[] = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      for (const u of data.users) {
        authUsers.push({
          id: u.id,
          email: u.email ?? null,
          email_confirmed_at: (u.email_confirmed_at ?? u.confirmed_at ?? null) as string | null,
          last_sign_in_at: u.last_sign_in_at ?? null,
          created_at: u.created_at,
        });
      }
      if (data.users.length < 200) break;
    }

    const [{ data: profiles }, { data: roles }, { data: invites }] = await Promise.all([
      admin.from("profiles").select("id, first_name, last_name, email, is_verified, is_suspended, account_type"),
      admin.from("user_roles").select("user_id, role"),
      admin
        .from("organization_invitations")
        .select("id, email, first_name, last_name, role, status, expires_at, accepted_by_user_id, created_at"),
    ]);

    const profileById = new Map((profiles ?? []).map((p: any) => [p.id, p]));
    const rolesFor = (id: string) =>
      (roles ?? []).filter((r: any) => r.user_id === id).map((r: any) => ({ role: r.role }));

    const invitesByEmail = new Map<string, any>();
    for (const inv of invites ?? []) {
      const key = (inv.email || "").toLowerCase();
      if (key) invitesByEmail.set(key, inv);
    }

    const rows = authUsers.map((u) => {
      const p: any = profileById.get(u.id);
      const invite = u.email ? invitesByEmail.get(u.email.toLowerCase()) : null;

      let account_state = "active";
      if (p?.is_suspended) account_state = "suspended";
      else if (!u.email_confirmed_at) account_state = "email_confirmation_pending";
      else if (!p) account_state = "registration_incomplete";
      else if (!u.last_sign_in_at) account_state = "registration_incomplete";

      return {
        id: u.id,
        email: p?.email || u.email || "N/A",
        is_verified: !!p?.is_verified,
        is_suspended: !!p?.is_suspended,
        account_type: p?.account_type ?? null,
        account_state,
        has_auth_user: true,
        has_profile: !!p,
        invitation_status: invite?.status ?? null,
        created_at: u.created_at,
        profiles: {
          first_name: p?.first_name ?? invite?.first_name ?? "",
          last_name: p?.last_name ?? invite?.last_name ?? "",
        },
        user_roles: rolesFor(u.id),
      };
    });

    // 2. Orphaned profiles (profile row without an auth user).
    const authIds = new Set(authUsers.map((u) => u.id));
    for (const p of (profiles ?? []) as any[]) {
      if (authIds.has(p.id)) continue;
      rows.push({
        id: p.id,
        email: p.email || "N/A",
        is_verified: !!p.is_verified,
        is_suspended: !!p.is_suspended,
        account_type: p.account_type ?? null,
        account_state: "orphaned_profile",
        has_auth_user: false,
        has_profile: true,
        invitation_status: null,
        created_at: null as unknown as string,
        profiles: { first_name: p.first_name ?? "", last_name: p.last_name ?? "" },
        user_roles: rolesFor(p.id),
      });
    }

    // 3. Invitations with no auth account yet (never registered).
    const authEmails = new Set(authUsers.map((u) => (u.email || "").toLowerCase()).filter(Boolean));
    for (const inv of (invites ?? []) as any[]) {
      const email = (inv.email || "").toLowerCase();
      if (!email || authEmails.has(email)) continue;
      const expired = inv.expires_at && new Date(inv.expires_at) < new Date();
      rows.push({
        id: `invite:${inv.id}`,
        email: inv.email,
        is_verified: false,
        is_suspended: false,
        account_type: inv.role ?? null,
        account_state:
          inv.status === "declined"
            ? "rejected"
            : expired
            ? "invitation_expired"
            : inv.status === "accepted"
            ? "registration_incomplete"
            : "invitation_pending",
        has_auth_user: false,
        has_profile: false,
        invitation_status: inv.status,
        created_at: inv.created_at,
        profiles: { first_name: inv.first_name ?? "", last_name: inv.last_name ?? "" },
        user_roles: [],
      });
    }

    return json({ users: rows });
  } catch (e) {
    console.error("admin-list-users error", e);
    return json({ error: "Unable to list users" }, 500);
  }
});
