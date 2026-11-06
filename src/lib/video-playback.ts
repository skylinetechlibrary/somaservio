export function videoSoundKey(userId: string) {
  return `soma_video_sound_v1:${userId}`;
}

export function preferredVideoMuted(value: string | null) {
  return value === "muted";
}

/** A blocked autoplay is temporary, not a change to the user's preference. */
export function autoplayWithSoundFallback(
  video: Pick<HTMLVideoElement, "muted" | "play" | "pause">,
  muted: boolean,
  onMuted: (value: boolean) => void,
  onPlaying: () => void,
  onBlocked: () => void,
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window,
) {
  let alive = true;
  const events = ["pointerdown", "touchend", "keydown"] as const;
  const remove = () => events.forEach(event => target.removeEventListener(event, restore, true));
  const restore = () => {
    if (!alive) return;
    remove();
    video.muted = muted;
    onMuted(muted);
    void video.play().then(() => { if (alive) onPlaying(); }).catch(() => {});
  };
  video.muted = muted;
  onMuted(muted);
  void video.play().then(() => { if (alive) onPlaying(); }).catch(error => {
    if (!alive || error?.name !== "NotAllowedError" || muted) return;
    video.muted = true;
    onMuted(true);
    onBlocked();
    events.forEach(event => target.addEventListener(event, restore, true));
    void video.play().then(() => { if (alive) onPlaying(); }).catch(() => {});
  });
  return () => { alive = false; remove(); video.pause(); };
}