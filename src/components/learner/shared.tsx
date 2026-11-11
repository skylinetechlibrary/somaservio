import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export const PageHeading = ({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <div className="min-w-0">
      <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
      {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const SectionCard = ({
  title,
  action,
  children,
  className,
}: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <Card className={cn("rounded-2xl border-border/60 shadow-sm", className)}>
    <CardContent className="p-4">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </CardContent>
  </Card>
);

export const EmptyState = ({ icon: Icon, title, hint }: { icon: any; title: string; hint?: string }) => (
  <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
    <Icon className="h-8 w-8 text-muted-foreground/60" />
    <p className="text-sm font-medium text-muted-foreground">{title}</p>
    {hint && <p className="max-w-sm text-xs text-muted-foreground/80">{hint}</p>}
  </div>
);

export const StatCard = ({
  icon: Icon,
  value,
  label,
  tone = "primary",
}: { icon: any; value: ReactNode; label: string; tone?: "primary" | "success" | "warning" | "accent" }) => {
  const tones: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    success: "bg-emerald-500/10 text-emerald-600",
    warning: "bg-amber-500/10 text-amber-600",
    accent: "bg-secondary/10 text-secondary",
  };
  return (
    <Card className="rounded-2xl border-border/60 shadow-sm">
      <CardContent className="flex flex-col items-start gap-2 p-3 min-[360px]:flex-row min-[360px]:items-center min-[360px]:gap-2.5 sm:gap-3 sm:p-4">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10", tones[tone])}>
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight">{value}</p>
          <p className="break-words text-xs leading-tight text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
};

export const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const formatDateTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "—";

export const timeAgo = (value?: string | null) => {
  if (!value) return "";
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
};
