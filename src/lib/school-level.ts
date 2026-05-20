/**
 * Maps a school category to the canonical education_level / education_levels
 * pair we store on `schools` for cross-platform level isolation.
 *
 * Categories: nursery | primary | secondary | mixed
 * - single-level categories set education_level = '<level>' and the
 *   matching single-entry education_levels array.
 * - 'mixed' clears education_level and stores all three levels so the
 *   school appears to nursery, primary, and secondary users alike.
 */
export const deriveSchoolLevelFields = (
  category: "nursery" | "primary" | "secondary" | "mixed" | string | null | undefined,
): { education_level: string | null; education_levels: string[] } => {
  switch (category) {
    case "nursery":
      return { education_level: "nursery", education_levels: ["nursery"] };
    case "primary":
      return { education_level: "primary", education_levels: ["primary"] };
    case "secondary":
      return { education_level: "secondary", education_levels: ["secondary"] };
    case "mixed":
      return { education_level: null, education_levels: ["nursery", "primary", "secondary"] };
    default:
      return { education_level: null, education_levels: [] };
  }
};
