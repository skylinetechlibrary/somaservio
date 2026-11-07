import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface CaptureGuardProps {
  active: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Best-effort screen-capture protection for paid documents.
 *
 * Browsers cannot fully stop operating-system screenshots, so this combines
 * deterrents: the document is hidden whenever the page loses focus or a
 * capture/print shortcut is pressed, printing is blanked, copying, dragging
 * and long-press saving are disabled, and a viewer-identifying watermark is
 * drawn over every page so any capture can be traced back.
 */
const CaptureGuard = ({ active, children, className = "" }: CaptureGuardProps) => {
  const { toast } = useToast();
  const [shielded, setShielded] = useState(false);
  const [viewer, setViewer] = useState("SOMA KONNECT");

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email;
      if (!cancelled && email) setViewer(email);
    });
    return () => { cancelled = true; };
  }, [active]);

  useEffect(() => {
    if (!active) { setShielded(false); return; }
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;

    const flash = (message?: string) => {
      setShielded(true);
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => {
        if (document.visibilityState === "visible" && document.hasFocus()) setShielded(false);
      }, 1500);
      void navigator.clipboard?.writeText?.("").catch(() => {});
      if (message) toast({ title: "Protected content", description: message, variant: "destructive" });
    };

    const onKey = (e: KeyboardEvent) => {
      const key = e.key?.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (key === "printscreen") { e.preventDefault(); flash("Screenshots are not allowed on paid resources."); return; }
      if (mod && (key === "p" || key === "s")) { e.preventDefault(); flash("Printing and saving are disabled for paid resources."); return; }
      if (e.metaKey && e.shiftKey && ["3", "4", "5", "s"].includes(key)) { e.preventDefault(); flash("Screenshots are not allowed on paid resources."); return; }
      if (mod && e.shiftKey && key === "s") { e.preventDefault(); flash(); }
    };
    const hide = () => {
      // Moving focus into an embedded frame is not leaving the page.
      if (document.activeElement?.tagName === "IFRAME") return;
      setShielded(true);
    };
    const show = () => {
      if (document.visibilityState === "visible") setShielded(false);
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? setShielded(true) : show());
    const onBeforePrint = () => setShielded(true);

    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("blur", hide);
    window.addEventListener("focus", show);
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", show);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(releaseTimer);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("blur", hide);
      window.removeEventListener("focus", show);
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", show);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, toast]);

  const marks = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);

  if (!active) return <div className={className}>{children}</div>;

  const block = (e: { preventDefault: () => void }) => e.preventDefault();

  return (
    <div
      data-capture-guard="on"
      className={`capture-guard relative select-none ${className}`}
      onContextMenu={block}
      onDragStart={block}
      onCopy={block}
      onCut={block}
    >
      <div className={`h-full w-full transition-[filter] duration-100 ${shielded ? "blur-2xl" : ""}`}>{children}</div>

      {/* Traceable watermark over every page */}
      <div className="pointer-events-none absolute inset-0 z-20 grid grid-cols-3 content-around overflow-hidden" aria-hidden="true">
        {marks.map((i) => (
          <span key={i} className="-rotate-[28deg] whitespace-nowrap text-center text-[11px] font-semibold text-muted-foreground/25 sm:text-xs">
            {viewer} · SOMA KONNECT
          </span>
        ))}
      </div>

      {shielded && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-background/95 p-6 text-center">
          <ShieldCheck className="h-10 w-10 text-primary" />
          <p className="text-sm font-semibold">Protected paid resource</p>
          <p className="max-w-xs text-xs text-muted-foreground">Screenshots and recordings are not allowed. Return to this page to continue reading.</p>
        </div>
      )}
    </div>
  );
};

export default CaptureGuard;
