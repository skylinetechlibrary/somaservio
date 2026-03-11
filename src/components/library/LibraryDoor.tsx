import { useState, useCallback, useRef } from "react";
import doorImg from "@/assets/library-door-full.png";

interface LibraryDoorProps {
  onOpen: () => void;
}

const useDoorSound = () => {
  const audioCtxRef = useRef<AudioContext | null>(null);

  const play = useCallback(() => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const duration = 1.2;
      const sampleRate = ctx.sampleRate;
      const bufferSize = sampleRate * duration;
      const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);

      // Deep wooden creak sound
      for (let i = 0; i < bufferSize; i++) {
        const t = i / sampleRate;
        const progress = t / duration;
        
        // Envelope: slow attack, sustained, then fade
        let envelope = 0;
        if (progress < 0.05) envelope = progress / 0.05;
        else if (progress < 0.7) envelope = 1;
        else envelope = 1 - ((progress - 0.7) / 0.3);
        
        // Low frequency creak
        const creak1 = Math.sin(2 * Math.PI * (40 + progress * 30) * t) * 0.3;
        // Higher frequency wood stress
        const creak2 = Math.sin(2 * Math.PI * (120 + Math.sin(t * 8) * 60) * t) * 0.15;
        // Friction noise
        const noise = (Math.random() * 2 - 1) * 0.08 * Math.pow(envelope, 2);
        // Low thud at start
        const thud = Math.sin(2 * Math.PI * 60 * t) * Math.exp(-t * 8) * 0.4;
        
        data[i] = (creak1 + creak2 + noise + thud) * envelope * 0.25;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 800;

      const gain = ctx.createGain();
      gain.gain.value = 0.4;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
    } catch {
      // Audio is enhancement only
    }
  }, []);

  return play;
};

const LibraryDoor = ({ onOpen }: LibraryDoorProps) => {
  const [isOpening, setIsOpening] = useState(false);
  const playDoorSound = useDoorSound();

  const handlePush = () => {
    if (isOpening) return;
    setIsOpening(true);
    playDoorSound();
    setTimeout(() => onOpen(), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-hidden cursor-pointer"
      onClick={handlePush}
      style={{ background: "transparent" }}
    >
      {/* The library content visible behind the opening doors */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          background: "radial-gradient(ellipse at center, rgba(255,220,140,0.5) 0%, rgba(255,180,60,0.15) 50%, transparent 80%)",
          opacity: isOpening ? 1 : 0,
        }}
      />

      {/* Single door image split into two halves */}
      <div className="relative w-full h-full flex">
        {/* Left half of the door */}
        <div
          className="w-1/2 h-full overflow-hidden transition-transform ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{
            transformOrigin: "left center",
            transform: isOpening ? "perspective(1200px) rotateY(-85deg)" : "perspective(1200px) rotateY(0deg)",
            transitionDuration: "1.3s",
            boxShadow: isOpening ? "10px 0 50px rgba(0,0,0,0.9)" : "none",
          }}
        >
          {/* "Soma Library" text on top of left door */}
          {!isOpening && (
            <div className="absolute top-0 left-0 right-0 z-10 pt-6 text-right pr-1">
              <span
                className="text-lg font-bold tracking-widest"
                style={{
                  color: "#d4a574",
                  textShadow: "0 2px 8px rgba(0,0,0,0.7), 0 0 20px rgba(180,120,40,0.4)",
                  fontFamily: "'Georgia', serif",
                }}
              >
                Soma
              </span>
            </div>
          )}
          <img
            src={doorImg}
            alt="Left door"
            className="h-full w-[200%] object-cover object-right"
          />
        </div>

        {/* Right half of the door */}
        <div
          className="w-1/2 h-full overflow-hidden transition-transform ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{
            transformOrigin: "right center",
            transform: isOpening ? "perspective(1200px) rotateY(85deg)" : "perspective(1200px) rotateY(0deg)",
            transitionDuration: "1.3s",
            boxShadow: isOpening ? "-10px 0 50px rgba(0,0,0,0.9)" : "none",
          }}
        >
          {/* "Library" text on top of right door */}
          {!isOpening && (
            <div className="absolute top-0 left-0 right-0 z-10 pt-6 text-left pl-1">
              <span
                className="text-lg font-bold tracking-widest"
                style={{
                  color: "#d4a574",
                  textShadow: "0 2px 8px rgba(0,0,0,0.7), 0 0 20px rgba(180,120,40,0.4)",
                  fontFamily: "'Georgia', serif",
                }}
              >
                Library
              </span>
            </div>
          )}
          <img
            src={doorImg}
            alt="Right door"
            className="h-full w-[200%] object-cover object-left"
            style={{ transform: "scaleX(-1)" }}
          />
        </div>
      </div>

      {/* Center seam line */}
      {!isOpening && (
        <div
          className="absolute left-1/2 top-0 bottom-0 z-30 w-[2px] -translate-x-1/2"
          style={{
            background: "linear-gradient(180deg, transparent 2%, rgba(40,20,5,0.9) 15%, rgba(60,30,10,1) 50%, rgba(40,20,5,0.9) 85%, transparent 98%)",
            boxShadow: "0 0 8px rgba(0,0,0,0.5)",
          }}
        />
      )}

      {/* Push to open indicator */}
      {!isOpening && (
        <div className="absolute bottom-20 z-30 flex flex-col items-center gap-2 animate-bounce">
          <div
            className="flex items-center gap-2 rounded-full px-6 py-3 backdrop-blur-sm"
            style={{
              background: "rgba(26,14,5,0.8)",
              border: "1px solid rgba(180,120,40,0.5)",
              boxShadow: "0 4px 20px rgba(0,0,0,0.6)",
            }}
          >
            <span className="font-bold text-base tracking-wide" style={{ color: "#d4a574" }}>
              Push to Open
            </span>
            <span className="text-xl">🤟</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default LibraryDoor;
