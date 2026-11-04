import { useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";

interface ProfileSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Profile tab search field. On desktop it is always a full input; on phone it
 * collapses to a search icon that expands into the input when tapped.
 */
export default function ProfileSearch({ value, onChange, placeholder, label, onOpenChange }: ProfileSearchProps) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  if (isMobile && !open && !value) {
    return (
      <Button
        variant="outline"
        size="icon"
        type="button"
        aria-label={`Search ${label}`}
        onClick={() => { setOpen(true); onOpenChange?.(true); }}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
      >
        <Search className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <div className="relative min-w-0 flex-1">
      <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input
        autoFocus={isMobile}
        placeholder={isMobile ? "Search..." : placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-9 pr-8 h-8"
        aria-label={`Search ${label}`}
      />
      {isMobile && (
        <Button
          variant="ghost"
          size="icon"
          type="button"
          aria-label="Close search"
          onClick={() => { onChange(""); setOpen(false); onOpenChange?.(false); }}
          className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
