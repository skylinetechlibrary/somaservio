import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { getSecretKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL_RE = /^[^\s@]+@[^\s@,]+\.[a-zA-Z]{2,}$/;

const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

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

/** Cryptographically secure 6-digit code (never logged, never returned). */
const generateCode = (): string => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1_000_000).padStart(6, "0");
};

const hashCode = async (code: string, userId: string): Promise<string> => {
  const pepper = Deno.env.get("EMAIL_CODE_PEPPER");
  if (!pepper) throw new Error("EMAIL_CODE_PEPPER is not configured");
  const data = new TextEncoder().encode(`${userId}:${code}:${pepper}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

/** Constant-time-ish comparison of two hex hashes. */
const safeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const findUserByEmail = async (client: ReturnType<typeof admin>, email: string) => {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 200 });
    if (error) break;
    const users = data?.users ?? [];
    const hit = users.find((u) => (u.email ?? "").trim().toLowerCase() === email);
    if (hit) return hit;
    if (users.length < 200) break;
  }
  return null;
};

const emailHtml = (code: string) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1f2937">
  <h2 style="margin:0 0 16px;color:#111827">Verify your SOMA KONNECT account</h2>
  <p>Hello,</p>
  <p>We received a request to create a SOMA KONNECT account using this email address.</p>
  <p style="margin:24px 0 8px">Your verification code is:</p>
  <div style="font-size:34px;font-weight:700;letter-spacing:10px;background:#f3f4f6;border-radius:10px;padding:16px;text-align:center;color:#111827">${code}</div>
  <p style="margin-top:24px">Enter this code in SOMA KONNECT to verify your email address.</p>
  <p><strong>This code expires in 10 minutes.</strong></p>
  <p style="color:#6b7280;font-size:13px">If you did not create this account, you can safely ignore this email.</p>
  <p style="color:#6b7280;font-size:13px">— SOMA KONNECT</p>
</div>`;

/**
 * Sends through Resend using the verified SOMA KONNECT sender only.
 * There is no test/dev fallback sender: a fallback such as onboarding@resend.dev
 * only delivers to the Resend account owner, so invited users never receive it
 * while the API still reports success.
 */
const sendEmail = async (
  to: string,
  code: string,
): Promise<{ ok: boolean; status?: number; detail?: string }> => {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) {
    console.error("RESEND_API_KEY missing — cannot send verification email");
    return { ok: false, detail: "resend_not_configured" };
  }

  const from = Deno.env.get("RESEND_FROM") ?? "SOMA KONNECT <noreply@somakonnect.com>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Verify your SOMA KONNECT account",
      html: emailHtml(code),
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    console.error("Resend send failed", res.status, text);
    return { ok: false, status: res.status, detail: text.slice(0, 500) };
  }
  console.log("Verification email accepted by Resend for", to, text.slice(0, 200));
  return { ok: true };
};


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? "");
    const email = String(body?.email ?? "").trim().toLowerCase();

    if (!email || !EMAIL_RE.test(email) || email.length > 255) {
      return json({ ok: false, reason: "invalid_email" }, 400);
    }

    // Only "send" and "verify" exist. Responses never reveal whether an
    // address is registered or already verified.
    if (action !== "send" && action !== "verify") {
      return json({ ok: false, reason: "unknown_action" }, 400);
    }
    if (action === "verify" && !/^\d{6}$/.test(String(body?.code ?? "").trim())) {
      return json({ ok: false, reason: "invalid_code" }, 400);
    }
    const genericSent = () => json({ ok: true, sent: true, expires_in: CODE_TTL_MS / 1000 });

    const client = admin();
    // A freshly created (invited) account can lag a moment behind in the admin
    // listing — retry briefly so the very first send after signup still works.
    let user = await findUserByEmail(client, email);
    for (let i = 0; !user && i < 3; i++) {
      await new Promise((r) => setTimeout(r, 600));
      user = await findUserByEmail(client, email);
    }
    if (!user) {
      return action === "send" ? genericSent() : json({ ok: false, reason: "no_active_code" }, 400);
    }

    const alreadyVerified = !!(user.email_confirmed_at ?? (user as any).confirmed_at);

    if (action === "send") {
      // Same answer as a real send; nothing is emailed to verified accounts.
      if (alreadyVerified) return genericSent();

      const { data: recent } = await client
        .from("email_verifications")
        .select("id, last_sent_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(MAX_SENDS_PER_HOUR);

      const now = Date.now();
      const last = recent?.[0];
      if (last) {
        const elapsed = now - new Date(last.last_sent_at).getTime();
        if (elapsed < RESEND_COOLDOWN_MS) {
          return json(
            { ok: false, reason: "cooldown", retry_after: Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000) },
            429,
          );
        }
      }
      const hourAgo = now - 60 * 60 * 1000;
      const sendsLastHour = (recent ?? []).filter((r) => new Date(r.created_at).getTime() > hourAgo).length;
      if (sendsLastHour >= MAX_SENDS_PER_HOUR) {
        return json({ ok: false, reason: "rate_limited" }, 429);
      }

      // Invalidate every previous outstanding code for this account.
      await client
        .from("email_verifications")
        .update({ used_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .is("verified_at", null)
        .is("used_at", null);

      const code = generateCode();
      const code_hash = await hashCode(code, user.id);
      const { data: inserted, error: insertError } = await client
        .from("email_verifications")
        .insert({
          user_id: user.id,
          email,
          code_hash,
          expires_at: new Date(now + CODE_TTL_MS).toISOString(),
          last_sent_at: new Date(now).toISOString(),
        })
        .select("id")
        .maybeSingle();
      if (insertError) {
        console.error("verification insert failed", insertError);
        return json({ ok: false, reason: "server_error" }, 500);
      }

      // The code is only "sent" once Resend accepts the request. On failure the
      // record is discarded so the user is not blocked by the resend cooldown.
      const sent = await sendEmail(email, code);
      if (!sent.ok) {
        if (inserted?.id) {
          await client.from("email_verifications").delete().eq("id", inserted.id);
        }
        return json({ ok: false, reason: "email_failed" }, 502);
      }

      return genericSent();
    }


    if (action === "verify") {
      const code = String(body?.code ?? "").trim();
      if (!/^\d{6}$/.test(code)) return json({ ok: false, reason: "invalid_code" }, 400);
      // Verified accounts have no active code; answer like any other inactive code.
      if (alreadyVerified) return json({ ok: false, reason: "no_active_code" }, 400);

      const { data: record } = await client
        .from("email_verifications")
        .select("*")
        .eq("user_id", user.id)
        .is("verified_at", null)
        .is("used_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!record) return json({ ok: false, reason: "no_active_code" }, 400);
      if (record.email.trim().toLowerCase() !== email) {
        return json({ ok: false, reason: "email_mismatch" }, 400);
      }
      if (new Date(record.expires_at).getTime() < Date.now()) {
        return json({ ok: false, reason: "expired" }, 400);
      }
      if (record.attempt_count >= MAX_ATTEMPTS) {
        return json({ ok: false, reason: "too_many_attempts" }, 429);
      }

      const submitted = await hashCode(code, user.id);
      if (!safeEqual(submitted, record.code_hash)) {
        const attempts = record.attempt_count + 1;
        await client
          .from("email_verifications")
          .update({
            attempt_count: attempts,
            ...(attempts >= MAX_ATTEMPTS ? { used_at: new Date().toISOString() } : {}),
          })
          .eq("id", record.id);
        return json(
          {
            ok: false,
            reason: attempts >= MAX_ATTEMPTS ? "too_many_attempts" : "incorrect",
            attempts_left: Math.max(0, MAX_ATTEMPTS - attempts),
          },
          400,
        );
      }

      const { error: confirmError } = await client.auth.admin.updateUserById(user.id, {
        email_confirm: true,
      });
      if (confirmError) {
        console.error("email confirm failed", confirmError);
        return json({ ok: false, reason: "server_error" }, 500);
      }

      const nowIso = new Date().toISOString();
      await client
        .from("email_verifications")
        .update({ verified_at: nowIso, used_at: nowIso, attempt_count: record.attempt_count + 1 })
        .eq("id", record.id);
      // Any other outstanding codes are invalidated as well.
      await client
        .from("email_verifications")
        .update({ used_at: nowIso })
        .eq("user_id", user.id)
        .is("used_at", null);

      return json({ ok: true, verified: true });
    }

    return json({ ok: false, reason: "unknown_action" }, 400);
  } catch (err) {
    console.error("email-verification error", err);
    return json({ ok: false, reason: "server_error" }, 500);
  }
});
