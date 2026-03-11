import { useState } from "react";
import { HandMetal } from "lucide-react";
import doorImg from "@/assets/library-door-left.png";

interface LibraryDoorProps {
  onOpen: () => void;
}

const LibraryDoor = ({ onOpen }: LibraryDoorProps) => {
  const [isOpening, setIsOpening] = useState(false);

  const handlePush = () => {
    if (isOpening) return;
    setIsOpening(true);
    setTimeout(() => onOpen(), 1200);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden cursor-pointer"
      onClick={handlePush}
      style={{ background: "linear-gradient(180deg, #1a0e05 0%, #2d1810 30%, #1a0e05 100%)" }}
    >
      {/* Warm light glow behind doors */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          background: "radial-gradient(ellipse at center, rgba(255,200,100,0.15) 0%, transparent 60%)",
          opacity: isOpening ? 1 : 0.3,
        }}
      />

      {/* Welcome text */}
      <div
        className={`absolute top-0 left-0 right-0 z-30 pt-12 pb-4 text-center transition-all duration-700 ${
          isOpening ? "opacity-0 -translate-y-8" : "opacity-100"
        }`}
        style={{ background: "linear-gradient(180deg, rgba(26,14,5,0.95) 0%, transparent 100%)" }}
      >
        <h1
          className="text-2xl font-bold tracking-wide"
          style={{ color: "#d4a574", textShadow: "0 2px 12px rgba(180,120,40,0.5)" }}
        >
          Welcome to Soma Library
        </h1>
        <div className="w-24 h-0.5 mx-auto mt-2 rounded-full" style={{ background: "linear-gradient(90deg, transparent, #b8860b, transparent)" }} />
      </div>

      {/* Golden light that appears when doors open */}
      <div
        className="absolute inset-0 z-10 transition-opacity duration-1000"
        style={{
          background: "radial-gradient(ellipse at center, rgba(255,220,140,0.6) 0%, rgba(255,180,60,0.2) 40%, transparent 70%)",
          opacity: isOpening ? 1 : 0,
        }}
      />

      {/* Door container - full screen */}
      <div className="absolute inset-0 z-20 flex">
        {/* Left door */}
        <div
          className="w-1/2 h-full overflow-hidden transition-transform ease-in-out"
          style={{
            transformOrigin: "left center",
            transform: isOpening ? "perspective(1200px) rotateY(-75deg)" : "perspective(1200px) rotateY(0deg)",
            transitionDuration: "1.1s",
            boxShadow: isOpening ? "10px 0 40px rgba(0,0,0,0.8)" : "none",
          }}
        >
          <img
            src={doorImg}
            alt="Left door"
            className="h-full w-[200%] object-cover object-right"
            style={{ filter: "brightness(0.9)" }}
          />
        </div>

        {/* Right door */}
        <div
          className="w-1/2 h-full overflow-hidden transition-transform ease-in-out"
          style={{
            transformOrigin: "right center",
            transform: isOpening ? "perspective(1200px) rotateY(75deg)" : "perspective(1200px) rotateY(0deg)",
            transitionDuration: "1.1s",
            boxShadow: isOpening ? "-10px 0 40px rgba(0,0,0,0.8)" : "none",
          }}
        >
          <img
            src={doorImg}
            alt="Right door"
            className="h-full w-[200%] object-cover object-left"
            style={{ filter: "brightness(0.9)", transform: "scaleX(-1)" }}
          />
        </div>
      </div>

      {/* Center seam line */}
      {!isOpening && (
        <div className="absolute left-1/2 top-0 bottom-0 z-30 w-px -translate-x-1/2" style={{ background: "linear-gradient(180deg, transparent 5%, rgba(180,120,40,0.3) 20%, rgba(180,120,40,0.5) 50%, rgba(180,120,40,0.3) 80%, transparent 95%)" }} />
      )}

      {/* Push to open indicator */}
      {!isOpening && (
        <div className="absolute bottom-24 z-30 flex flex-col items-center gap-2 animate-bounce">
          <div
            className="flex items-center gap-2 rounded-full px-6 py-3 shadow-lg backdrop-blur-sm"
            style={{
              background: "rgba(26,14,5,0.85)",
              border: "1px solid rgba(180,120,40,0.4)",
              boxShadow: "0 4px 20px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,200,100,0.1)",
            }}
          >
            <span className="font-bold text-base tracking-wide" style={{ color: "#d4a574" }}>
              Push to Open
            </span>
            <HandMetal className="h-6 w-6 animate-pulse" style={{ color: "#b8860b" }} />
          </div>
        </div>
      )}
    </div>
  );
};

export default LibraryDoor;
