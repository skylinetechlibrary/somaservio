import { useState } from "react";
import { HandMetal } from "lucide-react";
import libraryDoor from "@/assets/library-door.png";
import somaLogo from "@/assets/soma-logo-new.png";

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
    <div className="min-h-[80vh] flex flex-col items-center justify-center relative overflow-hidden">
      {/* Ambient glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-amber-950/30 via-background to-background" />
      
      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-amber-400/30 rounded-full animate-pulse"
            style={{
              left: `${15 + i * 15}%`,
              top: `${20 + (i % 3) * 25}%`,
              animationDelay: `${i * 0.5}s`,
              animationDuration: `${2 + i * 0.5}s`,
            }}
          />
        ))}
      </div>

      {/* Logo */}
      <div className="relative z-10 mb-4">
        <img src={somaLogo} alt="SOMA" className="h-12 w-12 rounded-full border-2 border-amber-600/50 shadow-lg shadow-amber-900/30" />
      </div>

      {/* Title */}
      <h1 className="relative z-10 text-2xl md:text-3xl font-bold text-amber-100 mb-1 tracking-wide">
        SOMA Library
      </h1>
      <p className="relative z-10 text-xs text-amber-300/60 mb-6">Welcome to your knowledge sanctuary</p>

      {/* Door container */}
      <div
        className={`relative z-10 cursor-pointer transition-all duration-[900ms] ease-in-out ${
          isOpening
            ? "scale-[2.5] opacity-0 blur-sm"
            : "scale-100 opacity-100 hover:scale-[1.02]"
        }`}
        onClick={handlePush}
      >
        <div className="relative">
          {/* Door glow effect */}
          <div className="absolute -inset-4 bg-amber-600/10 rounded-3xl blur-2xl" />
          
          <img
            src={libraryDoor}
            alt="Library Door"
            className="h-[45vh] max-h-[400px] w-auto object-contain relative z-10 drop-shadow-2xl"
          />

          {/* Light coming from under the door */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 h-4 bg-amber-400/20 blur-xl rounded-full" />
        </div>
      </div>

      {/* Push to open indicator */}
      {!isOpening && (
        <div className="relative z-10 mt-6 flex flex-col items-center gap-2 animate-bounce">
          <div className="flex items-center gap-2 bg-amber-900/40 backdrop-blur-sm border border-amber-600/30 rounded-full px-5 py-2.5 shadow-lg">
            <span className="text-amber-200 font-semibold text-sm">Push to Open</span>
            <HandMetal className="h-5 w-5 text-amber-400 animate-pulse" />
          </div>
          {/* Arrow pointing up to door */}
          <svg width="24" height="32" viewBox="0 0 24 32" className="text-amber-400/60 rotate-180">
            <path d="M12 0 L12 24 M4 16 L12 24 L20 16" stroke="currentColor" strokeWidth="2" fill="none" />
          </svg>
        </div>
      )}
    </div>
  );
};

export default LibraryDoor;
