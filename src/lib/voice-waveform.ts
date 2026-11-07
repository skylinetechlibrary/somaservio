export const VOICE_BARS = 40;
const MIN_LEVEL = 0.12;

/** Scale levels to 0..1 with a soft curve so quiet speech is still visible. */
export function normalizeLevels(levels: number[]): number[] {
  const max = levels.reduce((m, v) => Math.max(m, v), 0);
  if (max <= 0.0001) return levels.map(() => MIN_LEVEL);
  return levels.map(level => Math.max(MIN_LEVEL, Math.min(1, Math.sqrt(level / max))));
}

/** Root-mean-square loudness of one block of samples. */
export function rms(samples: ArrayLike<number>): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

/** Waveform bars from decoded audio samples: one RMS level per bar. */
export function peaksFromSamples(samples: ArrayLike<number>, bars = VOICE_BARS): number[] {
  if (!samples.length) return Array(bars).fill(MIN_LEVEL);
  const size = samples.length / bars;
  return normalizeLevels(Array.from({ length: bars }, (_, bar) => {
    const start = Math.floor(bar * size), end = Math.min(samples.length, Math.max(start + 1, Math.floor((bar + 1) * size)));
    let sum = 0;
    for (let i = start; i < end; i++) sum += samples[i] * samples[i];
    return end > start ? Math.sqrt(sum / (end - start)) : 0;
  }));
}

/** Compress live recording levels into a fixed number of bars, keeping the loudest moment of each slice. */
export function resampleLevels(levels: number[], bars = VOICE_BARS): number[] {
  if (!levels.length) return Array(bars).fill(MIN_LEVEL);
  return normalizeLevels(Array.from({ length: bars }, (_, i) => {
    const start = Math.floor(i * levels.length / bars);
    const end = Math.max(start + 1, Math.floor((i + 1) * levels.length / bars));
    let max = 0;
    for (let j = start; j < end && j < levels.length; j++) max = Math.max(max, levels[j]);
    return max;
  }));
}
