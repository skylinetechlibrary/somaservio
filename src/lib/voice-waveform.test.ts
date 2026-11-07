import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peaksFromSamples, resampleLevels, VOICE_BARS } from './voice-waveform';
test('waveform follows recorded loudness: loud speech gives taller bars than silence', () => {
  const samples = Array.from({ length: 4000 }, (_, i) => (i < 2000 ? 0.01 : 0.8) * Math.sin(i));
  const peaks = peaksFromSamples(samples, 4);
  assert.equal(peaks.length, 4);
  assert.ok(peaks[3] > peaks[0] * 3);
  assert.equal(Math.max(...peaks), 1);
});
test('silent audio gives flat minimum bars instead of fixed decorative shapes', () => {
  assert.deepEqual(new Set(peaksFromSamples(new Array(1000).fill(0))), new Set([0.12]));
});
test('live recording levels compress to the standard bar count keeping peaks', () => {
  const levels = Array.from({ length: 400 }, (_, i) => (i === 399 ? 1 : 0.05));
  const bars = resampleLevels(levels);
  assert.equal(bars.length, VOICE_BARS);
  assert.equal(bars.at(-1), 1);
  assert.ok(bars[0] < 0.5);
});
