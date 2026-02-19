import { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import somaLogo from "@/assets/soma-logo-new.png";
import onboarding1 from "@/assets/onboarding-1.png";
import onboarding2 from "@/assets/onboarding-2.png";
import onboarding3 from "@/assets/onboarding-3.png";
import { ChevronRight, BookOpen, GraduationCap, MessageCircle, Atom } from "lucide-react";

const slides = [
  {
    illustration: onboarding1,
    headline: "Learn Without Limits",
    subtext: "Access thousands of curated learning materials anytime, anywhere.",
    accentColor: "from-blue-500/20 to-amber-400/20",
    dotColor: "bg-blue-500",
  },
  {
    illustration: onboarding2,
    headline: "Track Progress & Excel",
    subtext: "Prepare for exams, explore opportunities, and improve every day.",
    accentColor: "from-emerald-500/20 to-amber-400/20",
    dotColor: "bg-emerald-500",
  },
  {
    illustration: onboarding3,
    headline: "Learn. Connect. Succeed.",
    subtext: "Chat with tutors, explore jobs, and join schools nationwide.",
    accentColor: "from-violet-500/20 to-amber-400/20",
    dotColor: "bg-violet-500",
  },
];

const WatermarkPattern = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
    {[...Array(6)].map((_, row) =>
      [...Array(5)].map((_, col) => {
        const icons = [BookOpen, GraduationCap, MessageCircle, Atom, BookOpen];
        const Icon = icons[(row * 5 + col) % icons.length];
        return (
          <Icon
            key={`${row}-${col}`}
            className="absolute text-foreground"
            style={{
              opacity: 0.03,
              width: 40,
              height: 40,
              top: `${row * 18 + 4}%`,
              left: `${col * 22 + 3}%`,
              transform: `rotate(${(row + col) * 15}deg)`,
            }}
          />
        );
      })
    )}
  </div>
);

const Onboarding = () => {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // If already logged in, skip onboarding
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) navigate("/", { replace: true });
    });
  }, [navigate]);

  const goTo = (index: number) => {
    if (animating || index === current) return;
    setAnimating(true);
    setTimeout(() => {
      setCurrent(index);
      setAnimating(false);
    }, 200);
  };

  const next = () => {
    if (current < slides.length - 1) goTo(current + 1);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    touchEndX.current = e.changedTouches[0].clientX;
    const diff = (touchStartX.current ?? 0) - (touchEndX.current ?? 0);
    if (Math.abs(diff) > 50) {
      if (diff > 0 && current < slides.length - 1) goTo(current + 1);
      if (diff < 0 && current > 0) goTo(current - 1);
    }
  };

  const slide = slides[current];
  const isLast = current === slides.length - 1;

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-between relative overflow-hidden bg-background"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background watermark */}
      <WatermarkPattern />

      {/* Soft gradient blob behind illustration */}
      <div
        className={`absolute top-0 left-0 right-0 h-[60%] bg-gradient-to-br ${slide.accentColor} transition-all duration-700 rounded-b-[60px]`}
      />

      {/* Top bar */}
      <div className="relative z-10 w-full flex items-center justify-between px-6 pt-12">
        <div className="flex items-center gap-2">
          <img src={somaLogo} alt="SOMA" className="h-8 w-8 rounded-full border border-border shadow-sm bg-card" />
          <span className="font-bold text-foreground text-base tracking-tight">SOMA</span>
        </div>
        {!isLast && (
          <button
            onClick={() => navigate("/auth")}
            className="text-sm text-muted-foreground font-medium hover:text-foreground transition-colors px-3 py-1 rounded-full hover:bg-muted"
          >
            Skip
          </button>
        )}
      </div>

      {/* Illustration */}
      <div className="relative z-10 flex-1 flex items-center justify-center w-full px-8 pt-4">
        <div
          className="w-full max-w-sm"
          style={{
            opacity: animating ? 0 : 1,
            transform: animating ? "scale(0.96) translateY(8px)" : "scale(1) translateY(0)",
            transition: "opacity 0.2s ease, transform 0.2s ease",
          }}
        >
          <img
            src={slide.illustration}
            alt={slide.headline}
            className="w-full h-64 object-contain drop-shadow-xl"
            draggable={false}
          />
        </div>
      </div>

      {/* Text + CTA card */}
      <div className="relative z-10 w-full px-4 pb-10">
        <div className="bg-card rounded-[24px] shadow-[0_8px_40px_-12px_hsl(220_20%_12%/0.15)] px-6 py-7 mx-auto max-w-md">

          {/* Pagination dots */}
          <div className="flex items-center justify-center gap-2 mb-5">
            {slides.map((s, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                aria-label={`Go to slide ${i + 1}`}
                className="transition-all duration-300 rounded-full"
                style={{
                  width: i === current ? 28 : 8,
                  height: 8,
                  backgroundColor: i === current
                    ? "hsl(var(--accent))"
                    : "hsl(var(--muted-foreground) / 0.3)",
                }}
              />
            ))}
          </div>

          {/* Headline & subtext */}
          <div
            style={{
              opacity: animating ? 0 : 1,
              transform: animating ? "translateY(6px)" : "translateY(0)",
              transition: "opacity 0.2s ease 0.05s, transform 0.2s ease 0.05s",
            }}
          >
            <h1 className="text-2xl font-bold text-foreground text-center leading-tight mb-2">
              {slide.headline}
            </h1>
            <p className="text-sm text-muted-foreground text-center leading-relaxed mb-6">
              {slide.subtext}
            </p>
          </div>

          {/* CTA */}
          {isLast ? (
            <Link to="/auth" replace>
              <button className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full font-semibold text-base text-primary-foreground shadow-lg active:scale-95 transition-transform"
                style={{ background: "var(--gradient-gold)" }}
              >
                Get Started
                <ChevronRight className="h-4 w-4" />
              </button>
            </Link>
          ) : (
            <button
              onClick={next}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full font-semibold text-base text-primary-foreground shadow-lg active:scale-95 transition-transform"
              style={{ background: "var(--gradient-gold)" }}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          {/* Login link */}
          <p className="text-center text-sm text-muted-foreground mt-4">
            Already have an account?{" "}
            <Link to="/auth" className="text-accent font-semibold hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
