import { useEffect, useState, memo } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { jobDeadlineCutoff } from "@/lib/job-rules";

interface Props {
  deadline?: string | null;
  className?: string;
  iconClassName?: string;
  green?: boolean;
}

function formatRemaining(ms: number) {
  if (ms <= 0) return { label: "Expired", tone: "expired" as const };
  const sec = Math.floor(ms / 1000);
  const min = Math.floor(sec / 60);
  const hr = Math.floor(min / 60);
  const day = Math.floor(hr / 24);

  let label: string;
  if (day >= 1) label = `${day} day${day === 1 ? "" : "s"} left`;
  else if (hr >= 1) label = `${hr} hour${hr === 1 ? "" : "s"} left`;
  else if (min >= 1) label = `${min} minute${min === 1 ? "" : "s"} left`;
  else label = `${sec} second${sec === 1 ? "" : "s"} left`;

  let tone: "normal" | "warn" | "critical" = "normal";
  if (hr < 24) tone = "warn";
  if (hr < 6) tone = "critical";
  return { label, tone };
}

const toneClasses = {
  normal: "text-muted-foreground",
  warn: "text-orange-500 font-medium",
  critical: "text-red-600 font-semibold animate-pulse",
  expired: "text-gray-500 font-medium",
  green: "text-green-600 font-medium",
};

const DeadlineCountdown = memo(({ deadline, className, iconClassName, green }: Props) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    const target = jobDeadlineCutoff(deadline);
    if (target === null) return;
    const remaining = target - Date.now();
    if (remaining <= 0) return;
    // tick frequency depends on remaining time to avoid rerender storms
    const interval = remaining > 24 * 3600 * 1000
      ? 60 * 60 * 1000 // hourly when > 1 day
      : remaining > 3600 * 1000
        ? 60 * 1000 // every minute when > 1 hour
        : 1000; // every second under 1 hour
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [deadline, now]);

  if (!deadline) return null;
  const target = jobDeadlineCutoff(deadline);
  if (target === null) return null;
  const { label, tone } = formatRemaining(target - now);
  const toneKey = green ? "green" : tone;

  return (
    <div className={cn("flex items-center gap-1 text-xs", toneClasses[toneKey], className)}>
      <Clock className={cn("h-3 w-3", iconClassName)} />
      <span>{label}</span>
    </div>
  );
});

DeadlineCountdown.displayName = "DeadlineCountdown";
export default DeadlineCountdown;
