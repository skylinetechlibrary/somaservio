import { useEffect, useState } from "react";

/** Live device pixel ratio; updates on browser zoom or when moving between screens. */
export function useDevicePixelRatio() {
  const [dpr, setDpr] = useState(() => (typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    let media: MediaQueryList | null = null;
    const listen = () => {
      const current = window.devicePixelRatio || 1;
      setDpr(current);
      media = window.matchMedia(`(resolution: ${current}dppx)`);
      media.addEventListener?.("change", onChange, { once: true });
    };
    const onChange = () => listen();
    listen();
    return () => media?.removeEventListener?.("change", onChange);
  }, []);

  return dpr;
}

/** Touch-first devices get a smaller canvas budget to stay within mobile memory. */
export function isCoarsePointer() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
}
