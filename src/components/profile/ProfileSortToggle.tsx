import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { ProfileContentSort } from "@/lib/profile-content-sort";

const SORT_OPTIONS: { value: ProfileContentSort; label: string }[] = [
  { value: "latest", label: "Latest" },
  { value: "popular", label: "Popular" },
  { value: "oldest", label: "Oldest" },
];

interface ProfileSortToggleProps {
  value: ProfileContentSort;
  onChange: (value: ProfileContentSort) => void;
  label: string;
  className?: string;
}

/**
 * Neutral segmented picker matching the search field height.
 */
export default function ProfileSortToggle({ value, onChange, label, className }: ProfileSortToggleProps) {
  return (
    <div
      role="group"
      aria-label={`Sort ${label}`}
      className={cn("flex h-8 w-fit shrink-0 items-center rounded-md bg-muted/60 p-0.5", className)}
    >
      {SORT_OPTIONS.map((option) => {
        const active = value === option.value;
        return (
          <Button
            variant="ghost"
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-full whitespace-nowrap rounded-[4px] border border-transparent px-2 py-0 text-[10px] font-medium leading-none transition-colors sm:px-3 sm:text-xs",
              active
                ? "border-border/40 bg-card text-foreground shadow-sm hover:bg-card hover:text-foreground"
                : "text-muted-foreground hover:bg-transparent hover:text-foreground"
            )}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
