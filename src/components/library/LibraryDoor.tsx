import { useState, useCallback, useRef } from "react";
import doorImg from "@/assets/library-door-full.png";

interface LibraryDoorProps {
  onOpen: () => void;
}

const useDoorSound = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const play = useCallback(() => {
    try {
      if (!audioRef.current) {
        audioRef.current = new Audio("/sounds/door-open.mp3");
        audioRef.current.volume = 0.5;
      }
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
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
      className="absolute inset-0 z-40 flex items-center justify-center overflow-hidden cursor-pointer"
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

      {/* Single door image split at its natural center */}
      <div className="relative w-full h-full flex">
        {/* Left half - shows left 50% of original image */}
        <div
          className="w-1/2 h-full overflow-hidden transition-transform ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{
            transformOrigin: "left center",
            transform: isOpening ? "perspective(1200px) rotateY(-85deg)" : "perspective(1200px) rotateY(0deg)",
            transitionDuration: "1.3s",
            boxShadow: isOpening ? "10px 0 50px rgba(0,0,0,0.9)" : "none",
          }}
        >
          <div className="h-full w-[200%] relative">
            <img
              src={doorImg}
              alt="Left door"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Right half - shows right 50% of original image */}
        <div
          className="w-1/2 h-full overflow-hidden transition-transform ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{
            transformOrigin: "right center",
            transform: isOpening ? "perspective(1200px) rotateY(85deg)" : "perspective(1200px) rotateY(0deg)",
            transitionDuration: "1.3s",
            boxShadow: isOpening ? "-10px 0 50px rgba(0,0,0,0.9)" : "none",
          }}
        >
          <div className="h-full w-[200%] relative" style={{ marginLeft: "-100%" }}>
            <img
              src={doorImg}
              alt="Right door"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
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
