let context: AudioContext | null = null;

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

/** Short two-note cue for starting and finishing a voice recording. Resolves once the cue has played. */
export function playRecordingCue(kind: 'start' | 'end'): Promise<void> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return Promise.resolve();
    void ctx.resume();
    const notes = kind === 'start' ? [620, 930] : [930, 520];
    const t0 = ctx.currentTime + 0.01;
    notes.forEach((frequency, i) => {
      const oscillator = ctx.createOscillator(), gain = ctx.createGain();
      const at = t0 + i * 0.09;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.2, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.085);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.09);
    });
    return new Promise(resolve => setTimeout(resolve, 200));
  } catch {
    return Promise.resolve();
  }
}
