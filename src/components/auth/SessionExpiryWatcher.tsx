import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  SESSION_EXPIRED_KEY, SESSION_META_KEY, evaluateSession, expiryMessage, metaForUser, readMeta,
  type SessionVerdict,
} from "@/lib/session-policy";

const ACTIVITY_WRITE_MS = 60_000;
const CHECK_MS = 60_000;

/**
 * Enforces the 30-day maximum / 7-day inactivity limits, and signs the user
 * out with a clear message when Supabase can no longer refresh the session.
 */
export default function SessionExpiryWatcher() {
  const navigate = useNavigate();

  useEffect(() => {
    let userInitiatedSignOut = false;
    let expiring = false;
    let lastWrite = 0;

    const load = () => readMeta(localStorage.getItem(SESSION_META_KEY));
    const save = (m: object) => { try { localStorage.setItem(SESSION_META_KEY, JSON.stringify(m)); } catch {} };

    const expire = async (verdict: SessionVerdict | "invalid") => {
      if (expiring) return;
      expiring = true;
      const msg = verdict === "invalid" ? expiryMessage("ok") : expiryMessage(verdict);
      try { localStorage.removeItem(SESSION_META_KEY); sessionStorage.setItem(SESSION_EXPIRED_KEY, msg); } catch {}
      // Revoke the refresh token on the server too; fall back to local clear.
      await supabase.auth.signOut().catch(() => supabase.auth.signOut({ scope: "local" }).catch(() => {}));
      toast.error("Session expired", { description: msg });
      navigate("/auth", { replace: true });
      expiring = false;
    };

    const check = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return;
      const meta = metaForUser(load(), user.id, Date.now());
      const verdict = evaluateSession(meta, Date.now());
      if (verdict !== "ok") return expire(verdict);
      save(meta);
    };

    const onActivity = () => {
      const now = Date.now();
      if (now - lastWrite < ACTIVITY_WRITE_MS) return;
      lastWrite = now;
      const m = load();
      if (!m) return;
      // Never revive an already-expired session through activity.
      if (evaluateSession(m, now) !== "ok") { void check(); return; }
      save({ ...m, lastActivity: now });
    };

    // Mark explicit sign-outs so they are not reported as expiry.
    const origSignOut = supabase.auth.signOut.bind(supabase.auth);
    (supabase.auth as any).signOut = (...args: any[]) => {
      if (!expiring) userInitiatedSignOut = true;
      return origSignOut(...args);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        const existing = load();
        // A fresh sign-in (not a restore) restarts the session clock.
        const fresh = !existing || existing.userId !== session.user.id || evaluateSession(existing, Date.now()) !== "ok";
        if (fresh) save({ userId: session.user.id, startedAt: Date.now(), lastActivity: Date.now() });
        setTimeout(() => void check(), 0);
      }
      if (event === "SIGNED_OUT") {
        const hadSession = !!load();
        try { localStorage.removeItem(SESSION_META_KEY); } catch {}
        if (hadSession && !userInitiatedSignOut && !expiring) {
          // Refresh token expired, revoked or invalid.
          try { sessionStorage.setItem(SESSION_EXPIRED_KEY, expiryMessage("ok")); } catch {}
          toast.error("Session expired", { description: expiryMessage("ok") });
          navigate("/auth", { replace: true });
        }
        userInitiatedSignOut = false;
      }
    });

    void check();
    const interval = window.setInterval(() => void check(), CHECK_MS);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      subscription.unsubscribe();
      window.clearInterval(interval);
      events.forEach((e) => window.removeEventListener(e, onActivity));
      document.removeEventListener("visibilitychange", onVisible);
      (supabase.auth as any).signOut = origSignOut;
    };
  }, [navigate]);

  return null;
}
