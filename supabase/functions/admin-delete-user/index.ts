import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = getPublishableKey();
    const serviceRoleKey = getSecretKey();
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Internal server error" }, 500);
    }

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const token = authHeader.replace("Bearer ", "").trim();

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Verify the caller's JWT with the service client (works with signing keys).
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    const callerId = userData?.user?.id;
    if (userErr || !callerId) {
      console.error("admin-delete-user auth failed:", userErr?.message);
      return json({ error: "Unauthorized" }, 401);
    }


    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: callerId,
      _role: "admin",
    });
    if (!isAdmin) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const targetUserId: string | undefined = body?.userId;
    if (!targetUserId) return json({ error: "userId is required" }, 400);
    if (targetUserId === callerId) return json({ error: "You cannot delete your own account" }, 400);

    // Detach uploads so they survive the account deletion.
    const detach: Array<Promise<unknown>> = [
      admin.from("videos").update({ user_id: null, owner_user_id: null }).eq("user_id", targetUserId),
      admin.from("videos").update({ owner_user_id: null }).eq("owner_user_id", targetUserId),
      admin
        .from("resources")
        .update({ uploader_id: null, uploaded_by_user_id: null, owner_user_id: null })
        .eq("uploader_id", targetUserId),
      admin
        .from("resources")
        .update({ uploaded_by_user_id: null, owner_user_id: null })
        .eq("uploaded_by_user_id", targetUserId),
      admin.from("resources").update({ owner_user_id: null }).eq("owner_user_id", targetUserId),
    ];
    await Promise.all(detach);

    // Everything else (profile, roles, interactions) cascades from auth.users.
    const { error: deleteErr } = await admin.auth.admin.deleteUser(targetUserId);
    if (deleteErr) {
      const detail =
        deleteErr.message ||
        (deleteErr as unknown as { error_description?: string })?.error_description ||
        `${deleteErr.name ?? "AuthError"} (status ${(deleteErr as unknown as { status?: number })?.status ?? "unknown"})`;
      console.error("admin-delete-user delete failed:", detail, JSON.stringify(deleteErr));

      // Fallback: some projects block the Auth admin API; delete the row directly.
      const res = await fetch(`${supabaseUrl}/rest/v1/rpc/admin_hard_delete_user`, {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ _user_id: targetUserId }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.error("admin-delete-user fallback failed:", text);
        let fallbackDetail = text;
        try {
          const parsed = JSON.parse(text) as { message?: string; error?: string };
          fallbackDetail = parsed.message || parsed.error || text;
        } catch {
          // Preserve the raw response when it is not JSON.
        }
        return json({ error: fallbackDetail || detail || "Delete failed" }, 400);
      }
      return json({ success: true });
    }

    return json({ success: true });
  } catch (error) {
    console.error("admin-delete-user error:", error);
    return json({ error: "Internal server error" }, 500);
  }
});
