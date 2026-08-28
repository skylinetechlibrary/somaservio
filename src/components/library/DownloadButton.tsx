import { useState } from "react";
import { Download, Check } from "lucide-react";

interface DownloadButtonProps {
  count: number;
  onClick: () => Promise<void> | void;
  /** Optional colour override (e.g. white icons on dark cards). */
  className?: string;
}

const DownloadButton = ({ count, onClick, className }: DownloadButtonProps) => {

  const [state, setState] = useState<"idle" | "downloading" | "done">("idle");
  const [progress, setProgress] = useState(0);

  const handleClick = async () => {
    if (state !== "idle") return;
    setState("downloading");
    setProgress(0);

    // Simulate progress while actual download happens
    const interval = setInterval(() => {
      setProgress((p) => Math.min(p + 8, 90));
    }, 100);

    try {
      await onClick();
      clearInterval(interval);
      setProgress(100);
      setState("done");
      setTimeout(() => {
        setState("idle");
        setProgress(0);
      }, 1500);
    } catch {
      clearInterval(interval);
      setState("idle");
      setProgress(0);
    }
  };

  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <button
      onClick={handleClick}
      className={`flex items-center gap-1 text-xs transition-colors hover:opacity-80 ${className || "text-muted-foreground hover:text-foreground"}`}
    >

      {state === "idle" && (
        <>
          <Download className="h-4 w-4" />
          <span>{count || 0}</span>
        </>
      )}
      {state === "downloading" && (
        <>
          <svg width="16" height="16" viewBox="0 0 18 18" className="animate-spin-slow">
            <circle
              cx="9"
              cy="9"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              opacity="0.2"
            />
            <circle
              cx="9"
              cy="9"
              r={radius}
              fill="none"
              stroke="hsl(142 71% 45%)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{ transition: "stroke-dashoffset 0.15s ease" }}
              transform="rotate(-90 9 9)"
            />
          </svg>
          <span>{count || 0}</span>
        </>
      )}
      {state === "done" && (
        <>
          <Check className="h-4 w-4 text-emerald-500" />
          <span className="text-emerald-500">{count || 0}</span>
        </>
      )}
    </button>
  );
};

export default DownloadButton;
