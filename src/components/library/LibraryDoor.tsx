import { useState } from "react";
import { HandMetal } from "lucide-react";
import libraryDoor from "@/assets/library-door-full.png";

interface LibraryDoorProps {
  onOpen: () => void;
}

const LibraryDoor = ({ onOpen }: LibraryDoorProps) => {
  const [isOpening, setIsOpening] = useState(false);

  const handlePush = () => {
    setIsOpening(true);
    setTimeout(() => onOpen(), 900);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-amber-950 via-amber-900 to-amber-950 overflow-hidden"
      onClick={handlePush}
      style={{ cursor: "pointer" }}
    >
      {/* Warm ambient glow overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(180,120,40,0.15)_0%,_transparent_70%)]" />

      {/* Door image - fills most of screen */}
      <div
        className={`relative z-10 flex-1 flex items-center justify-center w-full transition-all duration-[900ms] ease-in-out ${
          isOpening
            ? "scale-[3] opacity-0 blur-md"
            : "scale-100 opacity-100"
        }`}
      >
        <img
          src={libraryDoor}
          alt="Library Door"
          className="h-[85vh] max-w-[95vw] object-contain drop-shadow-[0_0_40px_rgba(180,120,40,0.4)]"
        />
      </div>

      {/* Push to open indicator */}
      {!isOpening && (
        <div className="absolute bottom-12 z-20 flex flex-col items-center gap-2 animate-bounce">
          <div className="flex items-center gap-2 bg-amber-950/80 backdrop-blur-sm border border-amber-600/40 rounded-full px-6 py-3 shadow-lg shadow-amber-900/50">
            <span className="text-amber-200 font-bold text-base tracking-wide">Push to Open</span>
            <HandMetal className="h-6 w-6 text-amber-400 animate-pulse" />
          </div>
          <svg width="24" height="32" viewBox="0 0 24 32" className="text-amber-400/60 rotate-180">
            <path d="M12 0 L12 24 M4 16 L12 24 L20 16" stroke="currentColor" strokeWidth="2" fill="none" />
          </svg>
        </div>
      )}
    </div>
  );
};

export default LibraryDoor;
