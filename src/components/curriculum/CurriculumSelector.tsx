import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCountries, useCurricula, useCountryEducationLevels } from "@/hooks/useCurriculum";

export interface CurriculumSelectionValue {
  countryId: string | null;
  educationLevel: string | null;
  curriculumId: string | null;
}

interface Props {
  value: CurriculumSelectionValue;
  onChange: (value: CurriculumSelectionValue) => void;
  showCountry?: boolean;
  showEducationLevel?: boolean;
  /** Restrict curricula to this list (e.g. the curricula a school is configured for). */
  restrictToCurriculumIds?: string[] | null;
  required?: boolean;
  compact?: boolean;
  labels?: { country?: string; level?: string; curriculum?: string };
}

/**
 * Country -> Education Level -> Curriculum cascade.
 * All options come from admin configuration in the database.
 */
const CurriculumSelector = ({
  value,
  onChange,
  showCountry = true,
  showEducationLevel = true,
  restrictToCurriculumIds = null,
  required = false,
  compact = false,
  labels,
}: Props) => {
  const { countries } = useCountries();
  const { levels } = useCountryEducationLevels(value.countryId);
  const { curricula, defaultCurriculumId } = useCurricula(value.countryId, value.educationLevel);

  const visibleCurricula = restrictToCurriculumIds
    ? curricula.filter((c) => restrictToCurriculumIds.includes(c.id))
    : curricula;

  // Default the curriculum from admin configuration when nothing valid is chosen.
  useEffect(() => {
    if (!value.countryId) return;
    const valid = visibleCurricula.some((c) => c.id === value.curriculumId);
    if (valid) return;
    const fallback =
      (defaultCurriculumId && visibleCurricula.some((c) => c.id === defaultCurriculumId)
        ? defaultCurriculumId
        : visibleCurricula[0]?.id) ?? null;
    if (fallback !== value.curriculumId) onChange({ ...value, curriculumId: fallback });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleCurricula.map((c) => c.id).join(","), defaultCurriculumId, value.countryId, value.educationLevel]);

  const cls = compact ? "h-8 text-xs" : "h-9 text-sm";

  return (
    <div className={compact ? "flex flex-wrap items-center gap-2" : "space-y-3"}>
      {showCountry && (
        <div className={compact ? "min-w-[130px]" : "space-y-1"}>
          {!compact && (
            <Label className="text-xs">
              {labels?.country ?? "Country"} {required && <span className="text-destructive">*</span>}
            </Label>
          )}
          <Select
            value={value.countryId ?? ""}
            onValueChange={(v) => onChange({ countryId: v, educationLevel: value.educationLevel, curriculumId: null })}
          >
            <SelectTrigger className={cls}><SelectValue placeholder="Country" /></SelectTrigger>
            <SelectContent className="bg-popover z-[60]">
              {countries.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  {c.flag_emoji ? `${c.flag_emoji} ` : ""}{c.name}{c.dial_code ? ` (${c.dial_code})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {showEducationLevel && (
        <div className={compact ? "min-w-[130px]" : "space-y-1"}>
          {!compact && (
            <Label className="text-xs">
              {labels?.level ?? "Education Level"} {required && <span className="text-destructive">*</span>}
            </Label>
          )}
          <Select
            value={value.educationLevel ?? ""}
            onValueChange={(v) => onChange({ ...value, educationLevel: v, curriculumId: null })}
            disabled={!value.countryId}
          >
            <SelectTrigger className={cls}><SelectValue placeholder="Education level" /></SelectTrigger>
            <SelectContent className="bg-popover z-[60]">
              {levels.map((l) => (
                <SelectItem key={l.id} value={l.id} className="text-xs">{l.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className={compact ? "min-w-[180px]" : "space-y-1"}>
        {!compact && (
          <Label className="text-xs">
            {labels?.curriculum ?? "Curriculum"} {required && <span className="text-destructive">*</span>}
          </Label>
        )}
        <Select
          value={value.curriculumId ?? ""}
          onValueChange={(v) => onChange({ ...value, curriculumId: v })}
          disabled={!value.countryId || visibleCurricula.length === 0}
        >
          <SelectTrigger className={cls}>
            <SelectValue placeholder={visibleCurricula.length ? "Curriculum" : "No curriculum configured"} />
          </SelectTrigger>
          <SelectContent className="bg-popover z-[60]">
            {visibleCurricula.map((c) => (
              <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default CurriculumSelector;
