import { CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS, type ClassLevel } from '@/lib/constants';

export interface SchoolClassOption {
  id: string;
  name: string;
}

const CATEGORY_LEVELS: Record<string, Array<keyof typeof CLASS_LEVELS_BY_EDUCATION>> = {
  nursery: ['early_years'],
  primary: ['primary'],
  secondary: ['secondary'],
  mixed: ['early_years', 'primary', 'secondary'],
};

const uniqueStrings = (values: Array<string | null | undefined>) => Array.from(
  new Set(
    values
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value)),
  ),
);

const flattenClassOptions = (
  levels: Array<keyof typeof CLASS_LEVELS_BY_EDUCATION>,
): SchoolClassOption[] => {
  const seen = new Set<string>();

  return levels
    .flatMap((level) => CLASS_LEVELS_BY_EDUCATION[level] ?? [])
    .filter((classOption) => {
      if (seen.has(classOption.id)) {
        return false;
      }

      seen.add(classOption.id);
      return true;
    })
    .map(({ id, name }) => ({ id, name }));
};

const ALL_CLASS_OPTIONS = flattenClassOptions(['early_years', 'primary', 'secondary', 'vocational', 'university']);

const getLookupSource = (availableClasses?: SchoolClassOption[]) => (
  availableClasses && availableClasses.length > 0 ? availableClasses : ALL_CLASS_OPTIONS
);

export const getCategoryLevels = (category: string) => (
  CATEGORY_LEVELS[category?.toLowerCase() ?? ''] ?? ['early_years', 'primary', 'secondary']
);

export const getClassLevelsForCategory = (category: string): SchoolClassOption[] => (
  flattenClassOptions(getCategoryLevels(category))
);

export const getClassNameById = (
  classId?: string | null,
  availableClasses?: SchoolClassOption[],
) => getLookupSource(availableClasses).find((option) => option.id === classId)?.name ?? null;

export const getClassIdByName = (
  className?: string | null,
  availableClasses?: SchoolClassOption[],
) => {
  if (!className) {
    return null;
  }

  const normalizedClassName = className.trim().toLowerCase();
  return getLookupSource(availableClasses).find(
    (option) => option.name.toLowerCase() === normalizedClassName,
  )?.id ?? null;
};

export const getClassNamesByIds = (
  classIds: Array<string | null | undefined>,
  availableClasses?: SchoolClassOption[],
) => uniqueStrings(classIds.map((classId) => getClassNameById(classId, availableClasses)));

export const mapClassNamesToIds = (
  classNames: Array<string | null | undefined>,
  availableClasses?: SchoolClassOption[],
) => uniqueStrings(classNames.map((className) => getClassIdByName(className, availableClasses)));

export const getSubjectsForClassId = (classId?: string | null): string[] => (
  classId && classId in SUBJECTS_BY_CLASS
    ? [...SUBJECTS_BY_CLASS[classId as ClassLevel]]
    : []
);

export const getSubjectsForClassIds = (classIds: Array<string | null | undefined>) => (
  uniqueStrings(classIds.flatMap((classId) => getSubjectsForClassId(classId)))
);
