import { History } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DraftRecoveryBarProps {
  onRestore: () => void;
  onDiscard: () => void;
  label?: string;
}

/**
 * Shown above a form when a recoverable unsaved draft exists.
 */
const DraftRecoveryBar = ({ onRestore, onDiscard, label }: DraftRecoveryBarProps) => (
  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
    <History className="h-4 w-4 shrink-0 text-primary" />
    <p className="min-w-0 flex-1 text-xs text-foreground/80">
      {label ?? "You have an unsaved draft. Restore it?"}
    </p>
    <div className="flex items-center gap-2">
      <Button type="button" size="sm" className="h-7 rounded-full px-3 text-xs" onClick={onRestore}>
        Restore draft
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 rounded-full px-3 text-xs"
        onClick={onDiscard}
      >
        Discard
      </Button>
    </div>
  </div>
);

export default DraftRecoveryBar;
