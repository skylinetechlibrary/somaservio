import React, { useEffect, useState } from "react";

interface PageFlipEffectProps {
  direction: "next" | "prev";
  active: boolean;
  onComplete: () => void;
}

const PageFlipEffect: React.FC<PageFlipEffectProps> = ({ direction, active, onComplete }) => {
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (active) {
      setAnimating(true);
      const timer = setTimeout(() => {
        setAnimating(false);
        onComplete();
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [active, onComplete]);

  if (!animating) return null;

  const isNext = direction === "next";

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden" style={{ perspective: "1200px" }}>
      <div
        className="absolute inset-0"
        style={{
          transformOrigin: isNext ? "left center" : "right center",
          animation: `pageFlip${isNext ? "Next" : "Prev"} 0.4s ease-out forwards`,
          background: "linear-gradient(to right, hsl(var(--card) / 0.9), hsl(var(--card) / 0.3))",
          boxShadow: isNext
            ? "-4px 0 20px hsl(var(--foreground) / 0.1)"
            : "4px 0 20px hsl(var(--foreground) / 0.1)",
        }}
      />
      <style>{`
        @keyframes pageFlipNext {
          0% { transform: rotateY(0deg); opacity: 1; }
          100% { transform: rotateY(-90deg); opacity: 0; }
        }
        @keyframes pageFlipPrev {
          0% { transform: rotateY(0deg); opacity: 1; }
          100% { transform: rotateY(90deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default PageFlipEffect;
