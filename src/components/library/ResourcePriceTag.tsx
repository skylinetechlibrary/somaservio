import { Lock, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { resourcePriceLabel, type PricedResource } from "@/lib/resource-pricing";

/** Price pill shown on the top-left corner of a resource thumbnail. */
export const ResourcePriceTag = ({ resource }: { resource: PricedResource }) => (
  <span
    className="absolute left-1.5 top-1.5 z-10 inline-flex max-w-[calc(100%-12px)] items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold leading-4 text-secondary-foreground shadow-md pointer-events-none"
    aria-label={`Price: ${resourcePriceLabel(resource)}`}
  >
    <Tag className="h-3 w-3 shrink-0 fill-current" />
    <span className="truncate tabular-nums">{resourcePriceLabel(resource)}</span>
  </span>
);

/** Replaces the download control on paid resources (view-only). */
export const LockedDownload = ({ count, className }: { count?: number; className?: string }) => {
  const { toast } = useToast();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        toast({ title: "View only", description: "Paid resources can be read in SOMA KONNECT but not downloaded." });
      }}
      className={`flex items-center gap-1 text-xs opacity-70 ${className || "text-muted-foreground"}`}
      title="Paid resources cannot be downloaded"
      aria-label="Download unavailable for paid resource"
    >
      <Lock className="h-4 w-4" />
      <span>{count || 0}</span>
    </button>
  );
};
