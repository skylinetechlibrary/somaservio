import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { School, User } from "lucide-react";
import { usePublishTargets } from "@/hooks/usePublishTargets";
import { cn } from "@/lib/utils";

interface PublishAsSelectorProps {
  /** null = My Profile (personal) */
  value: string | null;
  onChange: (schoolId: string | null) => void;
  /** Additional schools the same content is published to (multi-school teachers). */
  extraSchoolIds?: string[];
  onExtraSchoolIdsChange?: (ids: string[]) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * "Publish As" selector. Rendered only when the user has at least one active
 * authorized school relationship — solo creators never see it.
 */
const PublishAsSelector = ({ value, onChange, extraSchoolIds = [], onExtraSchoolIdsChange, className, disabled }: PublishAsSelectorProps) => {
  const { targets, hasSchoolTargets, loading } = usePublishTargets();

  if (loading || !hasSchoolTargets) return null;

  const otherSchools = targets.filter((t) => t.schoolId && t.schoolId !== value) as Array<{ schoolId: string; name: string }>;

  return (
    <div className={cn("space-y-2", className)}>
      <Label>Publish As *</Label>
      <RadioGroup
        value={value ?? "personal"}
        onValueChange={(v) => onChange(v === "personal" ? null : v)}
        className="grid gap-2 sm:grid-cols-2"
        disabled={disabled}
      >

        {targets.map((t) => {
          const id = t.schoolId ?? "personal";
          const selected = (value ?? "personal") === id;
          return (
            <label
              key={id}
              htmlFor={`publish-as-${id}`}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg border p-3 transition-colors",
                selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
              )}
            >
              <RadioGroupItem value={id} id={`publish-as-${id}`} />
              {t.schoolId ? (
                <School className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <User className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{t.name}</span>
            </label>
          );
        })}
      </RadioGroup>

      {value && onExtraSchoolIdsChange && otherSchools.length > 0 && (
        <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
          <Label className="text-xs">Also send to other schools</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {otherSchools.map((s) => (
              <label key={s.schoolId} className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  disabled={disabled}
                  checked={extraSchoolIds.includes(s.schoolId)}
                  onCheckedChange={() =>
                    onExtraSchoolIdsChange(
                      extraSchoolIds.includes(s.schoolId)
                        ? extraSchoolIds.filter((x) => x !== s.schoolId)
                        : [...extraSchoolIds, s.schoolId],
                    )
                  }
                />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
              </label>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">The resource will be published to each selected school separately.</p>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {value
          ? "This content will appear on the school page. You stay recorded as the uploader."
          : "This content stays on your personal profile and is never transferred to a school."}
      </p>

    </div>
  );
};

export default PublishAsSelector;
