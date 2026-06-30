import { useEffect, useRef } from "react";
import { trackView, trackHeartbeat, trackComplete, type ContentType } from "@/lib/tracker";

/**
 * Tracks a single content view + 10s watch heartbeats + completion at >=90%.
 * Pass `progressRef` returning current playback seconds and `duration` total seconds.
 * Safe to call without a video element — uses wall-clock time as a fallback.
 */
export function useWatchTracker(opts: {
  enabled: boolean;
  contentType: ContentType;
  contentId?: string | null;
  ownerId?: string | null;
  getCurrentSeconds?: () => number;
  duration?: number;
}) {
  const { enabled, contentType, contentId, ownerId, getCurrentSeconds, duration } = opts;
  const viewedRef = useRef(false);
  const completedRef = useRef(false);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled || !contentId) return;
    if (!viewedRef.current) {
      viewedRef.current = true;
      startedAtRef.current = Date.now();
      trackView(contentType, contentId, ownerId);
    }
    const id = setInterval(() => {
      const seconds = getCurrentSeconds?.() ?? Math.round((Date.now() - startedAtRef.current) / 1000);
      trackHeartbeat(contentType, contentId, ownerId, Math.max(0, Math.round(seconds)), duration);
      if (!completedRef.current && duration && seconds / duration >= 0.9) {
        completedRef.current = true;
        trackComplete(contentType, contentId, ownerId, Math.round(seconds), duration);
      }
    }, 10000);
    return () => clearInterval(id);
  }, [enabled, contentId, contentType, ownerId, duration, getCurrentSeconds]);
}
