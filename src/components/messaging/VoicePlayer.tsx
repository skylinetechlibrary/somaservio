import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Play, Pause } from 'lucide-react';
import { VOICE_BARS } from '@/lib/voice-waveform';

const SPEEDS = [1, 1.5, 2];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

interface Props {
  src?: string;
  peaks?: number[];
  duration?: number;
  /** Shown beside the player when paused (e.g. the sender's picture); replaced by the speed button while playing. */
  side?: ReactNode;
  sidePosition?: 'left' | 'right';
  /** Time and delivery ticks, shown on the right under the waveform. */
  meta?: ReactNode;
  onError?: () => void;
}

export function VoicePlayer({ src, peaks, duration: initialDuration = 0, side, sidePosition = 'right', meta, onError }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(initialDuration);
  const [speed, setSpeed] = useState(1);
  const bars = peaks?.length ? peaks : Array(VOICE_BARS).fill(0.2);

  useEffect(() => { if (!duration && initialDuration) setDuration(initialDuration); }, [initialDuration, duration]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const el = audio.current;
      if (el && duration) setProgress(Math.min(1, el.currentTime / duration));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  const toggle = () => {
    const el = audio.current;
    if (!el || !src) return;
    if (playing) el.pause();
    else { el.playbackRate = speed; void el.play().catch(() => onError?.()); }
  };
  const seek = (clientX: number) => {
    const el = audio.current, rect = wave.current?.getBoundingClientRect();
    if (!el || !rect || !duration) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    el.currentTime = ratio * duration;
    setProgress(ratio);
  };
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (audio.current) audio.current.playbackRate = next;
  };

  const sideSlot = side !== undefined && (
    <div className="h-10 w-10 shrink-0 grid place-items-center">
      {playing
        ? <button type="button" onClick={cycleSpeed} aria-label={`Playback speed ${speed}×`} className="h-6 min-w-9 px-1.5 rounded-full bg-muted-foreground/25 text-[11px] font-semibold">{speed}×</button>
        : side}
    </div>
  );

  return (
    <div className="flex items-center gap-2 w-[228px] sm:w-[260px] max-w-full" onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
      {sidePosition === 'left' && sideSlot}
      <button type="button" onClick={toggle} disabled={!src} aria-label={playing ? 'Pause voice message' : 'Play voice message'} className="h-8 w-7 shrink-0 grid place-items-center text-muted-foreground disabled:opacity-50">
        {playing ? <Pause className="h-6 w-6 fill-current" /> : <Play className="h-6 w-6 fill-current" />}
      </button>
      <div className="flex-1 min-w-0">
        <div
          ref={wave}
          role="slider"
          tabIndex={0}
          aria-label="Voice message position"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(progress * duration)}
          className="chat-wave relative cursor-pointer touch-none"
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); seek(e.clientX); }}
          onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e.clientX); }}
          onKeyDown={e => { const el = audio.current; if (!el || !duration) return; if (e.key === 'ArrowRight') el.currentTime = Math.min(duration, el.currentTime + 5); if (e.key === 'ArrowLeft') el.currentTime = Math.max(0, el.currentTime - 5); setProgress(el.currentTime / duration); }}
        >
          {bars.map((level, i) => <span key={i} data-played={(i + 0.5) / bars.length <= progress} style={{ height: `${Math.round(3 + level * 19)}px` }} />)}
          <span aria-hidden className="chat-wave-dot" style={{ left: `calc(${progress * 100}% - 6px)` }} />
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] leading-none text-muted-foreground mt-0.5">
          <span>{clock(playing || progress > 0 ? progress * duration : duration)}</span>
          {meta}
        </div>
      </div>
      {sidePosition === 'right' && sideSlot}
      {src && (
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => { setPlaying(false); setProgress(0); }}
          onLoadedMetadata={() => { const d = audio.current?.duration; if (d && Number.isFinite(d)) setDuration(d); }}
          onError={() => onError?.()}
        />
      )}
    </div>
  );
}
