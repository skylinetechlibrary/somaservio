import { cn } from "@/lib/utils";
import type { ProfileContentSort } from "@/lib/profile-content-sort";

const SORT_OPTIONS: { value: ProfileContentSort; label: string }[] = [
  { value: "popular", label: "Popular" },
  { value: "latest", label: "Latest" },
  { value: "oldest", label: "Oldest" },
];

interface ProfileSortToggleProps {
  value: ProfileContentSort;
  onChange: (value: ProfileContentSort) => void;
  label: string;
  className?: string;
}

/**
 * Inline Popular / Latest / Oldest picker. Each option is its own independent
 * pill (not a single joined card) and the row matches the search field height.
 */
export default function ProfileSortToggle({ value, onChange, label, className }: ProfileSortToggleProps) {
  return (
    <div
      role="group"
      aria-label={`Sort ${label}`}
      className={cn("flex h-8 shrink-0 items-center gap-1", className)}
    >
      {SORT_OPTIONS.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-full whitespace-nowrap rounded-full border px-2 text-[10px] font-medium leading-none transition-colors sm:px-3 sm:text-xs",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
