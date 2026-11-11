import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ResourceViewMode } from "@/hooks/useResourceViewMode";

/** Grid / List switch for portal resource collections. */
export default function ResourceViewToggle({
  value,
  onChange,
  className,
}: {
  value: ResourceViewMode;
  onChange: (v: ResourceViewMode) => void;
  className?: string;
}) {
  const opts = [
    { id: "grid" as const, label: "Grid view", Icon: LayoutGrid },
    { id: "list" as const, label: "List view", Icon: List },
  ];
  return (
    <div role="group" aria-label="Display format" className={cn("inline-flex shrink-0 rounded-lg border border-border bg-muted/40 p-0.5", className)}>
      {opts.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          aria-pressed={value === id}
          aria-label={label}
          title={label}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
            value === id ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </div>
  );
}
