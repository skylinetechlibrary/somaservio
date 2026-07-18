// Teacher invitation edge function.
// Actions: create | resend | cancel | accept | decline | list
// Uses standard Supabase auth (JWT verified in-code) + service role for writes.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const APP_URL = Deno.env.get("APP_URL") ?? "https://somakonnect.com";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sendInviteEmail(opts: {
  to: string;
  schoolName: string;
  inviterName: string;
  link: string;
}) {
  if (!RESEND_API_KEY) return { sent: false, reason: "no_key" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "SOMA Konnect <onboarding@resend.dev>",
        to: [opts.to],
        subject: `You've been invited to join ${opts.schoolName} on SOMA Konnect`,
        html: `
          <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111">
            <h2 style="margin:0 0 12px">You've been invited to teach at ${opts.schoolName}</h2>
            <p>${opts.inviterName} invited you to join <strong>${opts.schoolName}</strong> as a teacher on SOMA Konnect.</p>
            <p>Click the button below to accept the invitation. If you don't have an account yet, you can create one in seconds.</p>
            <p style="margin:24px 0">
              <a href="${opts.link}" style="background:#3448d1;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Accept invitation</a>
            </p>
            <p style="font-size:12px;color:#666">Or open this link: <br/><a href="${opts.link}">${opts.link}</a></p>
            <p style="font-size:12px;color:#666">This invitation expires in 7 days.</p>
          </div>`,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error("Resend failed", res.status, body);
      return { sent: false, reason: "provider_error", details: body };
    }
    return { sent: true };
  } catch (e) {
    console.error("Resend error", e);
    return { sent: false, reason: "exception" };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData } = await userClient.auth.getUser(jwt);
    const user = userData?.user ?? null;

    const body = await req.json();
    const action = body.action as string;

    // ---------- CREATE ----------
    if (action === "create") {
      if (!user) return json({ error: "unauthenticated" }, 401);
      const { school_id, email, phone, first_name, last_name, subjects, department, role_title, qualification } = body;
      if (!school_id) return json({ error: "school_id required" }, 400);
      if (!email && !phone) return json({ error: "email or phone required" }, 400);

      // Verify school ownership
      const { data: school } = await admin
        .from("schools")
        .select("id, name, owner_id")
        .eq("id", school_id)
        .single();
      if (!school || school.owner_id !== user.id) return json({ error: "forbidden" }, 403);

      // Look up existing user by email
      let existingUserId: string | null = null;
      if (email) {
        const { data: profs } = await admin
          .from("profiles")
          .select("id")
          .ilike("email", email)
          .limit(1);
        if (profs && profs.length > 0) existingUserId = profs[0].id;
      }

      const token = generateToken();
      const expires_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const { data: invite, error: invErr } = await admin
        .from("organization_invitations")
        .insert({
          org_type: "school",
          org_id: school_id,
          role: "teacher",
          invited_by: user.id,
          email: email ?? null,
          phone: phone ?? null,
          first_name: first_name ?? null,
          last_name: last_name ?? null,
          metadata: { subjects: subjects ?? [], department, role_title, qualification },
          token,
          status: "pending",
          expires_at,
        })
        .select()
        .single();
      if (invErr) return json({ error: invErr.message }, 400);

      // If user exists, create pending employment row now
      if (existingUserId) {
        await admin.from("school_teacher_employments").insert({
          school_id,
          user_id: existingUserId,
          status: "pending_invite",
          role_title: role_title ?? null,
          department: department ?? null,
          subjects: subjects ?? null,
          qualification: qualification ?? null,
          invited_by: user.id,
          invitation_id: invite.id,
        });
      }

      const link = `${APP_URL}/invitations/${token}`;
      const inviterName = user.user_metadata?.full_name ?? user.email ?? "A school admin";

      let emailResult: any = { sent: false, reason: "no_email" };
      if (email) {
        emailResult = await sendInviteEmail({
          to: email,
          schoolName: school.name,
          inviterName,
          link,
        });
      }

      const whatsappText = encodeURIComponent(
        `You've been invited to join ${school.name} on SOMA Konnect. Accept here: ${link}`,
      );
      const whatsappUrl = phone
        ? `https://wa.me/${phone.replace(/[^0-9]/g, "")}?text=${whatsappText}`
        : `https://wa.me/?text=${whatsappText}`;

      return json({ invitation: invite, link, whatsappUrl, email: emailResult });
    }

    // ---------- RESEND ----------
    if (action === "resend") {
      if (!user) return json({ error: "unauthenticated" }, 401);
      const { invitation_id } = body;
      const { data: invite } = await admin
        .from("organization_invitations")
        .select("*, schools:org_id(name, owner_id)")
        .eq("id", invitation_id)
        .single();
      if (!invite) return json({ error: "not_found" }, 404);
      if ((invite as any).schools?.owner_id !== user.id) return json({ error: "forbidden" }, 403);
      const link = `${APP_URL}/invitations/${invite.token}`;
      const emailResult = invite.email
        ? await sendInviteEmail({
            to: invite.email,
            schoolName: (invite as any).schools?.name ?? "the school",
            inviterName: user.email ?? "A school admin",
            link,
          })
        : { sent: false, reason: "no_email" };
      return json({ ok: true, link, email: emailResult });
    }

    // ---------- CANCEL ----------
    if (action === "cancel") {
      if (!user) return json({ error: "unauthenticated" }, 401);
      const { invitation_id } = body;
      const { data: invite } = await admin
        .from("organization_invitations")
        .select("id, org_id, status, schools:org_id(owner_id)")
        .eq("id", invitation_id)
        .single();
      if (!invite) return json({ error: "not_found" }, 404);
      if ((invite as any).schools?.owner_id !== user.id) return json({ error: "forbidden" }, 403);
      await admin
        .from("organization_invitations")
        .update({ status: "cancelled" })
        .eq("id", invitation_id);
      await admin
        .from("school_teacher_employments")
        .update({ status: "declined", ended_at: new Date().toISOString() })
        .eq("invitation_id", invitation_id)
        .eq("status", "pending_invite");
      return json({ ok: true });
    }

    // ---------- ACCEPT ----------
    if (action === "accept") {
      if (!user) return json({ error: "unauthenticated" }, 401);
      const { token } = body;
      const { data: invite } = await admin
        .from("organization_invitations")
        .select("*")
        .eq("token", token)
        .single();
      if (!invite) return json({ error: "invalid_token" }, 404);
      if (invite.status !== "pending") return json({ error: `already_${invite.status}` }, 400);
      if (new Date(invite.expires_at).getTime() < Date.now()) {
        await admin.from("organization_invitations").update({ status: "expired" }).eq("id", invite.id);
        return json({ error: "expired" }, 400);
      }

      const meta = (invite.metadata as any) ?? {};

      // Upsert employment: either update existing pending row or create new active row
      const { data: existing } = await admin
        .from("school_teacher_employments")
        .select("id")
        .eq("invitation_id", invite.id)
        .maybeSingle();

      if (existing) {
        await admin
          .from("school_teacher_employments")
          .update({
            user_id: user.id,
            status: "active",
            started_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
      } else {
        await admin.from("school_teacher_employments").insert({
          school_id: invite.org_id,
          user_id: user.id,
          status: "active",
          role_title: meta.role_title ?? null,
          department: meta.department ?? null,
          subjects: meta.subjects ?? null,
          qualification: meta.qualification ?? null,
          invited_by: invite.invited_by,
          invitation_id: invite.id,
          started_at: new Date().toISOString(),
        });
      }

      await admin
        .from("organization_invitations")
        .update({
          status: "accepted",
          accepted_by_user_id: user.id,
          accepted_at: new Date().toISOString(),
        })
        .eq("id", invite.id);

      return json({ ok: true, school_id: invite.org_id });
    }

    // ---------- DECLINE ----------
    if (action === "decline") {
      const { token } = body;
      const { data: invite } = await admin
        .from("organization_invitations")
        .select("id, status")
        .eq("token", token)
        .single();
      if (!invite) return json({ error: "invalid_token" }, 404);
      if (invite.status !== "pending") return json({ error: `already_${invite.status}` }, 400);
      await admin
        .from("organization_invitations")
        .update({ status: "declined" })
        .eq("id", invite.id);
      await admin
        .from("school_teacher_employments")
        .update({ status: "declined", ended_at: new Date().toISOString() })
        .eq("invitation_id", invite.id);
      return json({ ok: true });
    }

    // ---------- LOOKUP (public, by token) ----------
    if (action === "lookup") {
      const { token } = body;
      const { data: invite } = await admin
        .from("organization_invitations")
        .select("id, org_id, role, email, first_name, last_name, status, expires_at, metadata")
        .eq("token", token)
        .single();
      if (!invite) return json({ error: "invalid_token" }, 404);
      const { data: school } = await admin
        .from("schools")
        .select("id, name, logo_url, slug")
        .eq("id", invite.org_id)
        .single();
      return json({ invitation: invite, school });
    }

    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
