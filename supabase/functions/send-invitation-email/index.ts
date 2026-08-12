import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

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
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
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
    const email = String(body?.email ?? "").trim().toLowerCase();

    if (!token) return json({ ok: false, reason: "invalid_token" }, 400);
    if (!email || !EMAIL_RE.test(email) || email.length > 255) {
      return json({ ok: false, reason: "invalid_email" }, 400);
    }

    const { data, error } = await client.rpc("get_invitation_by_token", { _token: token });
    if (error) return json({ ok: false, reason: error.message }, 400);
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
