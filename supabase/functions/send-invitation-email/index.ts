import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL_RE = /^[^\s@]+@[^\s@,]+\.[a-zA-Z]{2,}$/;
const SITE_URL = "https://somakonnect.com";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const admin = () =>
  createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    getSecretKey(),
    { auth: { persistSession: false } },
  );

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

const emailHtml = (opts: {
  schoolName: string;
  roleLabel: string;
  invitedBy: string | null;
  link: string;
  expires: string | null;
}) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937">
  <h2 style="margin:0 0 8px;color:#111827">${escapeHtml(opts.schoolName)}</h2>
  <p style="margin:0 0 20px;color:#4b5563">invites you to join as a ${escapeHtml(opts.roleLabel)} on SOMA KONNECT.</p>
  ${opts.invitedBy ? `<p style="margin:0 0 8px"><strong>Invited by:</strong> ${escapeHtml(opts.invitedBy)}</p>` : ""}
  ${opts.expires ? `<p style="margin:0 0 20px;color:#6b7280;font-size:13px">This invitation expires on ${escapeHtml(opts.expires)}.</p>` : ""}
  <p style="margin:28px 0">
    <a href="${opts.link}" style="background:#2b46d4;color:#ffffff;text-decoration:none;padding:14px 26px;border-radius:10px;font-weight:700;display:inline-block">Accept invitation</a>
  </p>
  <p style="color:#6b7280;font-size:13px">Or open this link:<br><a href="${opts.link}" style="color:#2b46d4">${opts.link}</a></p>
  <p style="color:#6b7280;font-size:13px">Accepting only adds a school relationship. Your profile, followers and personal content stay yours.</p>
  <p style="color:#6b7280;font-size:13px">— SOMA KONNECT</p>
</div>`;

const sendEmail = async (to: string, subject: string, html: string) => {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return { ok: false, reason: "resend_not_configured" };

  const post = async (from: string) => {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    if (!res.ok) console.error("Resend send failed", res.status, await res.text());
    return res.ok;
  };

  const preferred = Deno.env.get("RESEND_FROM") ?? "SOMA KONNECT <noreply@somakonnect.com>";
  if (await post(preferred)) return { ok: true };
  if (await post("SOMA KONNECT <onboarding@resend.dev>")) return { ok: true };
  return { ok: false, reason: "send_failed" };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Only signed-in users (the inviters) may trigger invitation emails.
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) return json({ ok: false, reason: "unauthorized" }, 401);

    const client = admin();
    const { data: userData, error: userErr } = await client.auth.getUser(jwt);
    if (userErr || !userData?.user) return json({ ok: false, reason: "unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const token = String(body?.token ?? "").trim();
    if (!token || token.length > 200) return json({ ok: false, reason: "invalid_token" }, 400);

    const { data: row } = await client
      .from("organization_invitations")
      .select("id, org_type, org_id, role, invited_by, email, status, expires_at, metadata")
      .eq("token", token)
      .maybeSingle();
    if (!row || row.org_type !== "school") return json({ ok: false, reason: "invitation_not_found" }, 404);

    // Only the inviter, someone who manages the inviting school, or a platform
    // admin may email an invitation.
    const callerId = userData.user.id;
    let allowed = row.invited_by === callerId;
    if (!allowed) {
      const caller = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        getPublishableKey(),
        { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } },
      );
      const { data: manages } = await caller.rpc("can_manage_school", { _school_id: row.org_id });
      allowed = manages === true;
    }
    if (!allowed) {
      const { data: roles } = await client.from("user_roles").select("role")
        .eq("user_id", callerId).eq("role", "admin").limit(1);
      allowed = (roles ?? []).length > 0;
    }
    if (!allowed) return json({ ok: false, reason: "invitation_not_found" }, 404);

    if (row.status !== "pending" || (row.expires_at && new Date(row.expires_at).getTime() < Date.now())) {
      return json({ ok: false, reason: "invitation_not_pending" }, 400);
    }

    // The recipient is always the address stored on the invitation (or the
    // invited account's own address) — never one supplied by the request.
    let email = String(row.email ?? "").trim().toLowerCase();
    const targetUserId = (row.metadata as any)?.target_user_id;
    if (!email && typeof targetUserId === "string") {
      const { data: target } = await client.auth.admin.getUserById(targetUserId);
      email = String(target?.user?.email ?? "").trim().toLowerCase();
    }
    if (!email || !EMAIL_RE.test(email) || email.length > 255) {
      return json({ ok: false, reason: "invitation_has_no_email" }, 400);
    }
    const requested = String(body?.email ?? "").trim().toLowerCase();
    if (requested && requested !== email) return json({ ok: false, reason: "email_mismatch" }, 400);

    const { data, error } = await client.rpc("get_invitation_by_token", { _token: token });
    if (error) return json({ ok: false, reason: "invitation_not_found" }, 404);
    const inv = (data as any[])?.[0];
    if (!inv) return json({ ok: false, reason: "invitation_not_found" }, 404);

    const link = `${SITE_URL}/invite/${encodeURIComponent(token)}`;
    const roleLabel = inv.role === "learner" ? "learner" : "teacher";
    const html = emailHtml({
      schoolName: inv.school_name ?? "A school",
      roleLabel,
      invitedBy: inv.invited_by_name ?? null,
      link,
      expires: inv.expires_at ? new Date(inv.expires_at).toDateString() : null,
    });

    const sent = await sendEmail(
      email,
      `Invitation to join ${inv.school_name ?? "a school"} on SOMA KONNECT`,
      html,
    );
    if (!sent.ok) return json(sent, 502);

    return json({ ok: true });
  } catch (e) {
    console.error("send-invitation-email error", e);
    return json({ ok: false, reason: "unexpected_error" }, 500);
  }
});
