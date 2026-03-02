import React, { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";

interface BookletOpeningProps {
  title: string;
  onComplete: () => void;
}

const BookletOpening: React.FC<BookletOpeningProps> = ({ title, onComplete }) => {
  const [phase, setPhase] = useState<"closed" | "opening" | "done">("closed");

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("opening"), 100);
    const t2 = setTimeout(() => {
      setPhase("done");
      onComplete();
    }, 700);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="relative" style={{ perspective: "1200px" }}>
        {/* Book cover */}
        <div
          className="relative rounded-lg overflow-hidden transition-all duration-500 ease-out"
          style={{
            width: "240px",
            height: "340px",
            transformStyle: "preserve-3d",
            transform: phase === "opening" ? "rotateY(-30deg) scale(1.05)" : "rotateY(0deg) scale(1)",
            boxShadow: phase === "opening"
              ? "8px 8px 30px hsl(var(--foreground) / 0.25)"
              : "4px 4px 16px hsl(var(--foreground) / 0.15)",
          }}
        >
          {/* Front cover */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-lg border border-border"
            style={{
              background: "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.85))",
              backfaceVisibility: "hidden",
              transformOrigin: "left center",
              transform: phase === "opening" ? "rotateY(-120deg)" : "rotateY(0deg)",
              transition: "transform 0.5s ease-out",
            }}
          >
            <BookOpen className="h-12 w-12 text-primary-foreground/80" />
            <p className="text-primary-foreground font-semibold text-sm text-center px-6 leading-snug line-clamp-3">
              {title}
            </p>
            <div className="absolute bottom-4 left-0 right-0 flex justify-center">
              <span className="text-primary-foreground/50 text-xs tracking-wider uppercase">SOMA</span>
            </div>
          </div>

          {/* Inside page */}
          <div
            className="absolute inset-0 rounded-lg border border-border"
            style={{
              background: "hsl(var(--card))",
              backfaceVisibility: "hidden",
            }}
          >
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookletOpening;
