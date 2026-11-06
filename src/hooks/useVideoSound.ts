import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { preferredVideoMuted, videoSoundKey } from "@/lib/video-playback";

const eventName = "soma-video-sound";
function read(userId: string | null) {
  try { return userId ? preferredVideoMuted(localStorage.getItem(videoSoundKey(userId))) : false; }
  catch { return false; }
}

export function useVideoSound() {
  const [userId, setUserId] = useState<string | null>(null);
  const [isMuted, updateMuted] = useState(false);
  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (alive) setUserId(data.session?.user.id ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    updateMuted(read(userId));
    const sync = () => updateMuted(read(userId));
    window.addEventListener(eventName, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(eventName, sync); window.removeEventListener("storage", sync); };
  }, [userId]);
  const setIsMuted = useCallback((muted: boolean) => {
    updateMuted(muted);
    if (!userId) return;
    try { localStorage.setItem(videoSoundKey(userId), muted ? "muted" : "sound"); } catch {}
    window.dispatchEvent(new Event(eventName));
  }, [userId]);
  const rememberWatched = useCallback(() => {
    if (!userId) return;
    try {
      if (localStorage.getItem(videoSoundKey(userId)) === null) {
        localStorage.setItem(videoSoundKey(userId), isMuted ? "muted" : "sound");
      }
    } catch {}
  }, [userId, isMuted]);
  return { isMuted, setIsMuted, rememberWatched };
}