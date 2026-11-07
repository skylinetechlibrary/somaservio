import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Paperclip, Mic, X, Square, Smile, Lock, ChevronLeft, Trash2 } from 'lucide-react';
import { uploadMessageMedia } from '@/lib/messaging-media';
import { attachmentError, ATTACHMENT_MAX_COUNT, recordingMime } from '@/lib/messaging-rules';
import { rms, resampleLevels } from '@/lib/voice-waveform';
import { playRecordingCue, getAudioContext } from '@/lib/chat-sounds';
import { toast } from 'sonner';
import { sendTypingIndicator } from '@/hooks/useTypingIndicator';
import { VoicePlayer } from './VoicePlayer';

export interface MessageInputProps { conversationId: string; onSend: (content: string, type?: 'text' | 'image' | 'voice' | 'file', mediaUrl?: string, fileName?: string, fileSize?: number, voiceDuration?: number) => Promise<void>; replyLabel?: string; onCancelReply?: () => void }
type Mode = 'idle' | 'hold' | 'locked';
const LOCK_DISTANCE = 50, CANCEL_DISTANCE = 90, TAP_MS = 350, LIVE_BARS = 48;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export const MessageInput = ({ conversationId, onSend, replyLabel, onCancelReply }: MessageInputProps) => {
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [progress, setProgress] = useState(0);
  const [mode, setMode] = useState<Mode>('idle'), [duration, setDuration] = useState(0), [levels, setLevels] = useState<number[]>([]), [dragY, setDragY] = useState(0);
  const [preview, setPreview] = useState<{ file: File; url: string; duration: number; peaks: number[] } | null>(null), [emoji, setEmoji] = useState(false);
  const files = useRef<HTMLInputElement>(null), input = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), chunks = useRef<Blob[]>([]), allLevels = useRef<number[]>([]);
  const meter = useRef<{ stop: () => void } | null>(null), started = useRef(0), cancelled = useRef(false), starting = useRef(false), abort = useRef(false);
  const modeRef = useRef<Mode>('idle'), press = useRef<{ x: number; y: number; t: number; active: boolean } | null>(null);
  const previewRef = useRef(preview); previewRef.current = preview;
  const setRecordMode = (next: Mode) => { modeRef.current = next; setMode(next); };
  const recording = mode !== 'idle';

  const releaseMedia = () => { meter.current?.stop(); meter.current = null; stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  useEffect(() => () => { cancelled.current = true; if (recorder.current?.state === 'recording') recorder.current.stop(); releaseMedia(); if (previewRef.current) URL.revokeObjectURL(previewRef.current.url); }, []);
  useEffect(() => { if (!recording) return; const timer = setInterval(() => setDuration(Math.floor((Date.now() - started.current) / 1000)), 250); return () => clearInterval(timer); }, [recording]);
  useEffect(() => { if (replyLabel) input.current?.focus(); }, [replyLabel]);

  const clearPreview = () => { if (preview) URL.revokeObjectURL(preview.url); setPreview(null); };
  const send = async () => { if (!message.trim() || busy) return; setBusy(true); try { await onSend(message.trim()); setMessage(''); onCancelReply?.(); void sendTypingIndicator(conversationId, false); } catch { setMessage(''); /* failed bubble keeps the stable ID for retry */ } finally { setBusy(false); } };
  const upload = async (file: File, seconds?: number) => { const url = await uploadMessageMedia(file, conversationId, setProgress); await onSend('', seconds !== undefined ? 'voice' : file.type.startsWith('image/') ? 'image' : 'file', url, file.name, file.size, seconds); onCancelReply?.(); };
  const selectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => { const selected = Array.from(e.target.files || []); e.target.value = ''; if (selected.length > ATTACHMENT_MAX_COUNT) { toast.error('Select at most 10 attachments'); return; } const invalid = selected.map(attachmentError).find(Boolean); if (invalid) { toast.error(invalid); return; } setBusy(true); try { for (const file of selected) await upload(file); } catch (err) { toast.error(err instanceof Error ? err.message : 'Attachment failed'); } finally { setBusy(false); setProgress(0); } };

  /** Measures loudness while recording so the waveform follows the speaker's voice. */
  const startMeter = (media: MediaStream) => {
    const ctx = getAudioContext(); if (!ctx) return;
    void ctx.resume();
    const source = ctx.createMediaStreamSource(media), analyser = ctx.createAnalyser();
    analyser.fftSize = 1024; source.connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    const timer = setInterval(() => { analyser.getFloatTimeDomainData(buffer); const level = rms(buffer); allLevels.current.push(level); setLevels(prev => [...prev.slice(-(LIVE_BARS - 1)), level]); }, 80);
    meter.current = { stop: () => { clearInterval(timer); source.disconnect(); } };
  };

  const start = async () => {
    if (starting.current || recorder.current?.state === 'recording') return;
    starting.current = true; abort.current = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Voice recording is unavailable in this browser');
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (abort.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current = media;
      await playRecordingCue('start');
      if (abort.current) { releaseMedia(); return; }
      const mime = recordingMime(t => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
      recorder.current = r; cancelled.current = false; chunks.current = []; allLevels.current = []; setLevels([]); started.current = Date.now(); setDuration(0);
      r.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data); };
      r.onstop = () => {
        releaseMedia(); recorder.current = null;
        if (cancelled.current) return;
        const type = r.mimeType || chunks.current[0]?.type || 'audio/webm';
        const blob = new Blob(chunks.current, { type });
        const seconds = Math.max(1, Math.round((Date.now() - started.current) / 1000));
        const file = new File([blob], `voice-${Date.now()}.${type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'}`, { type });
        setPreview({ file, url: URL.createObjectURL(blob), duration: seconds, peaks: resampleLevels(allLevels.current) });
      };
      startMeter(media);
      r.start(250);
      if (modeRef.current === 'idle') setRecordMode('locked');
    } catch (e) {
      releaseMedia(); setRecordMode('idle');
      toast.error(e instanceof Error && e.name !== 'NotAllowedError' ? e.message : 'Allow microphone access to record voice messages');
    } finally { starting.current = false; }
  };
  const stop = (cancel = false) => {
    setRecordMode('idle'); setDragY(0); press.current = null;
    if (!recorder.current) { abort.current = true; releaseMedia(); return; }
    cancelled.current = cancel;
    if (recorder.current.state !== 'inactive') recorder.current.stop();
    void playRecordingCue('end');
  };

  // Mic gestures: tap to record hands-free, hold to record and release to finish, drag up to lock, drag left to cancel.
  const micDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || busy) return;
    e.preventDefault();
    if (modeRef.current === 'locked') { stop(); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), active: true };
    setRecordMode('hold'); void start();
  };
  const micMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = press.current; if (!p?.active || modeRef.current !== 'hold') return;
    const dy = e.clientY - p.y, dx = e.clientX - p.x;
    setDragY(Math.min(0, dy));
    if (dy < -LOCK_DISTANCE) { p.active = false; setDragY(0); setRecordMode('locked'); navigator.vibrate?.(15); }
    else if (dx < -CANCEL_DISTANCE) { p.active = false; stop(true); }
  };
  const micUp = () => {
    const p = press.current; if (!p?.active) return;
    p.active = false; setDragY(0);
    if (modeRef.current !== 'hold') return;
    if (Date.now() - p.t < TAP_MS) setRecordMode('locked'); else stop();
  };

  const sendVoice = async () => {
    if (!preview) return;
    setBusy(true);
    try { await upload(preview.file, preview.duration); clearPreview(); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Voice message failed'); }
    finally { setBusy(false); setProgress(0); }
  };

  const live = levels.length ? resampleLevels(levels, levels.length) : [];
  const showMic = !message.trim() && !preview;

  return <div className="shrink-0 border-t bg-card p-2 sm:p-3 pb-[max(.5rem,env(safe-area-inset-bottom))]">
    {replyLabel && <div className="flex items-center gap-2 border-l-2 border-primary px-2 py-1 mb-2 text-xs"><span className="flex-1 truncate">Replying to {replyLabel}</span><Button size="icon" variant="ghost" className="h-6 w-6" aria-label="Cancel reply" onClick={onCancelReply}><X className="h-3 w-3" /></Button></div>}
    <div className="flex items-center gap-1 sm:gap-2">
      <div className="flex-1 min-w-0 flex items-center gap-1 sm:gap-2">
        {recording ? <>
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label="Cancel recording" onClick={() => stop(true)}><Trash2 className="h-5 w-5" /></Button>
          <span className="chat-record-dot shrink-0" aria-hidden />
          <span className="text-sm tabular-nums shrink-0" role="timer" aria-label="Recording duration">{clock(duration)}</span>
          <div className="chat-live-wave flex-1 min-w-0" aria-hidden>{live.map((level, i) => <span key={i} style={{ height: `${Math.round(3 + level * 23)}px` }} />)}</div>
          {mode === 'hold' && <span className="hidden min-[380px]:flex items-center text-xs text-muted-foreground shrink-0"><ChevronLeft className="h-3.5 w-3.5" />Slide to cancel</span>}
        </> : preview ? <>
          <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Discard voice message" onClick={clearPreview}><Trash2 className="h-5 w-5" /></Button>
          <div className="flex-1 min-w-0 rounded-full bg-muted px-3 py-1"><VoicePlayer src={preview.url} peaks={preview.peaks} duration={preview.duration} /></div>
        </> : <>
          <Button size="icon" variant="ghost" className="shrink-0 h-9 w-9" aria-label="Emoji" onClick={() => setEmoji(!emoji)}><Smile className="h-5 w-5" /></Button>
          <Input ref={input} aria-label="Message" maxLength={10000} value={message} onChange={e => { setMessage(e.target.value); void sendTypingIndicator(conversationId, !!e.target.value); }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder="Type a message…" className="h-9 min-w-0 flex-1 rounded-2xl bg-muted border-0" />
          <input ref={files} type="file" multiple className="hidden" onChange={selectFiles} />
          <Button variant="ghost" size="icon" className="shrink-0 h-9 w-9" disabled={busy} aria-label="Attach files" onClick={() => files.current?.click()}><Paperclip className="h-5 w-5" /></Button>
        </>}
      </div>
      <div className="relative shrink-0">
        {mode === 'hold' && <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 flex flex-col items-center gap-1 rounded-full bg-muted px-2 py-2 text-muted-foreground shadow" style={{ transform: `translate(-50%, ${dragY}px)` }} aria-hidden><Lock className="h-4 w-4" /><ChevronLeft className="h-3.5 w-3.5 rotate-90" /></div>}
        {preview ? (
          <Button size="icon" className="h-10 w-10 rounded-full" aria-label="Send voice message" disabled={busy} onClick={() => void sendVoice()}><Send className="h-5 w-5" /></Button>
        ) : showMic ? (
          <Button
            size="icon"
            className={`h-10 w-10 rounded-full select-none touch-none transition-transform ${mode === 'hold' ? 'scale-125' : ''}`}
            disabled={busy}
            aria-label={mode === 'locked' ? 'Stop recording' : 'Record voice message'}
            onPointerDown={micDown}
            onPointerMove={micMove}
            onPointerUp={micUp}
            onPointerCancel={() => { if (modeRef.current === 'hold') setRecordMode('locked'); press.current = null; setDragY(0); }}
            onContextMenu={e => e.preventDefault()}
            onClick={e => { if (e.detail !== 0) return; if (modeRef.current === 'locked') stop(); else { setRecordMode('locked'); void start(); } }}
          >
            {mode === 'locked' ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
          </Button>
        ) : (
          <Button size="icon" className="h-10 w-10 rounded-full" disabled={busy} aria-label="Send message" onClick={() => void send()}><Send className="h-5 w-5" /></Button>
        )}
      </div>
    </div>
    {emoji && !recording && <div className="flex flex-wrap gap-1 pt-2">{['😀', '😂', '❤️', '👍', '🙏', '🎉', '😊', '😢'].map(e => <Button key={e} size="icon" variant="ghost" onClick={() => { setMessage(m => m + e); setEmoji(false); }}>{e}</Button>)}</div>}
    {busy && <div className="text-xs text-muted-foreground mt-1" role="status">{progress ? `Uploading · ${progress}%` : 'Sending…'}<progress max={100} value={progress} className="w-full h-1" /></div>}
  </div>;
};
