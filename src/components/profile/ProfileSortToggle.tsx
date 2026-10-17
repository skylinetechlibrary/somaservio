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
 * Inline Popular / Latest / Oldest picker. Renders as a single horizontal
 * pill group so it can sit on the same line as the search field.
 */
export default function ProfileSortToggle({ value, onChange, label, className }: ProfileSortToggleProps) {
  return (
    <div
      role="group"
      aria-label={`Sort ${label}`}
      className={cn(
        "flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-muted/50 p-0.5",
        className
      )}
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
              "whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium leading-none transition-colors sm:px-3 sm:text-xs",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-background hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
