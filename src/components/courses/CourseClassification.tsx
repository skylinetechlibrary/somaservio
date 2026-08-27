import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  useCountries,
  useCurricula,
  useCurriculumEducationLevels,
  useCurriculumClasses,
  useCurriculumSubjects,
} from "@/hooks/useCurriculum";
import { DIFFICULTIES, type CourseType } from "@/hooks/useCourses";

export interface ClassificationValue {
  country_id: string | null;
  curriculum_id: string | null;
  education_level: string | null;
  curriculum_class_id: string | null;
  curriculum_subject_id: string | null;
  industry: string | null;
  skill: string | null;
  outcome: string | null;
  difficulty: string | null;
}

interface Props {
  courseType: CourseType;
  value: ClassificationValue;
  onChange: (patch: Partial<ClassificationValue>) => void;
  /** When publishing for a school, the country is fixed to the school's country. */
  lockedCountryId?: string | null;
  /** Restrict curricula to the ones a school is configured with. */
  allowedCurriculumIds?: string[] | null;
}

/**
 * Country -> Curriculum -> Education Level -> Class -> Subject.
 * Every option comes from the admin-managed curriculum architecture; nothing is
 * typed by hand and options never mix across curricula.
 */
const CourseClassification = ({ courseType, value, onChange, lockedCountryId, allowedCurriculumIds }: Props) => {
  const { countries } = useCountries();
  const countryId = lockedCountryId ?? value.country_id;
  const { curricula } = useCurricula(countryId, null);
  const { levels } = useCurriculumEducationLevels(countryId, value.curriculum_id);
  const { classes } = useCurriculumClasses(value.curriculum_id, value.education_level);
  const { subjects } = useCurriculumSubjects(value.curriculum_class_id);

  const visibleCurricula = allowedCurriculumIds?.length
    ? curricula.filter((c) => allowedCurriculumIds.includes(c.id))
    : curricula;

  useEffect(() => {
    if (lockedCountryId && value.country_id !== lockedCountryId) onChange({ country_id: lockedCountryId });
  }, [lockedCountryId, value.country_id, onChange]);

  // A single available curriculum is selected automatically.
  useEffect(() => {
    if (!value.curriculum_id && visibleCurricula.length === 1) onChange({ curriculum_id: visibleCurricula[0].id });
  }, [visibleCurricula, value.curriculum_id, onChange]);

  const isAcademic = courseType === "academic";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label>Country *</Label>
        <Select
          value={countryId ?? ""}
          disabled={!!lockedCountryId}
          onValueChange={(v) =>
            onChange({ country_id: v, curriculum_id: null, education_level: null, curriculum_class_id: null, curriculum_subject_id: null })
          }
        >
          <SelectTrigger><SelectValue placeholder="Select country" /></SelectTrigger>
          <SelectContent className="bg-popover">
            {countries.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.flag_emoji ? `${c.flag_emoji} ` : ""}{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isAcademic ? (
        <>
          <div className="space-y-2">
            <Label>Curriculum *</Label>
            <Select
              value={value.curriculum_id ?? ""}
              disabled={!countryId}
              onValueChange={(v) => onChange({ curriculum_id: v, education_level: null, curriculum_class_id: null, curriculum_subject_id: null })}
            >
              <SelectTrigger><SelectValue placeholder="Select curriculum" /></SelectTrigger>
              <SelectContent className="bg-popover">
                {visibleCurricula.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Education Level *</Label>
            <Select
              value={value.education_level ?? ""}
              disabled={!value.curriculum_id}
              onValueChange={(v) => onChange({ education_level: v, curriculum_class_id: null, curriculum_subject_id: null })}
            >
              <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
              <SelectContent className="bg-popover">
                {levels.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Class *</Label>
            <Select
              value={value.curriculum_class_id ?? ""}
              disabled={!value.curriculum_id}
              onValueChange={(v) => onChange({ curriculum_class_id: v, curriculum_subject_id: null })}
            >
              <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
              <SelectContent className="bg-popover">
                {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Subject *</Label>
            <Select
              value={value.curriculum_subject_id ?? ""}
              disabled={!value.curriculum_class_id}
              onValueChange={(v) => onChange({ curriculum_subject_id: v })}
            >
              <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
              <SelectContent className="bg-popover">
                {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </>
      ) : (
        <>
          <div className="space-y-2">
            <Label>Industry / Category *</Label>
            <Input value={value.industry ?? ""} onChange={(e) => onChange({ industry: e.target.value })} placeholder="e.g. Agriculture" />
          </div>
          <div className="space-y-2">
            <Label>Skill Domain *</Label>
            <Input value={value.skill ?? ""} onChange={(e) => onChange({ skill: e.target.value })} placeholder="e.g. Poultry Farming" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Practical Outcome</Label>
            <Input value={value.outcome ?? ""} onChange={(e) => onChange({ outcome: e.target.value })} placeholder="e.g. Commercial Layer Management" />
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label>Difficulty</Label>
        <Select value={value.difficulty ?? "beginner"} onValueChange={(v) => onChange({ difficulty: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent className="bg-popover">
            {DIFFICULTIES.map((d) => <SelectItem key={d} value={d} className="capitalize">{d}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default CourseClassification;
