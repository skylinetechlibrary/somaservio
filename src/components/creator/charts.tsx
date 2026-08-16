import { useId } from "react";

export const Sparkline = ({
  data,
  color = "hsl(var(--primary))",
  className = "h-8 w-20",
}: {
  data: number[];
  color?: string;
  className?: string;
}) => {
  const id = useId();
  const points = data && data.length > 1 ? data : [0, 0];
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = max - min || 1;
  const w = 100;
  const h = 32;
  const step = w / (points.length - 1);
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(2)},${(h - ((p - min) / span) * (h - 4) - 2).toFixed(2)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#g-${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export const Donut = ({
  segments,
  total,
  caption,
  size = 180,
}: {
  segments: DonutSegment[];
  total: number;
  caption: string;
  size?: number;
}) => {
  const radius = 56;
  const circ = 2 * Math.PI * radius;
  const sum = segments.reduce((s, x) => s + x.value, 0) || 1;
  let offset = 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="20" />
        {segments.map((s) => {
          const len = (s.value / sum) * circ;
          const el = (
            <circle
              key={s.label}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth="20"
              strokeDasharray={`${len} ${circ - len}`}
              strokeDashoffset={-offset}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold">{total.toLocaleString()}</span>
        <span className="text-[11px] text-muted-foreground">{caption}</span>
      </div>
    </div>
  );
};

export const SEGMENT_COLORS = [
  "hsl(var(--primary))",
  "hsl(160 84% 39%)",
  "hsl(38 92% 50%)",
  "hsl(0 84% 60%)",
  "hsl(262 83% 58%)",
  "hsl(215 16% 60%)",
];
