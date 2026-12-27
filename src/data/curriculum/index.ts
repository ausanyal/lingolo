import { LanguageCode, VocabItem } from "@/types/lingolo";
import { GLOBAL_CURRICULUM } from "./globalLanguages";
import { INDIAN_CURRICULUM_PART1 } from "./indianLanguagesPart1";
import { INDIAN_CURRICULUM_PART2 } from "./indianLanguagesPart2";

export { LESSON_UNITS } from "./units";

export const CURRICULUM_BY_LANGUAGE: Record<LanguageCode, VocabItem[]> = {
  ...GLOBAL_CURRICULUM,
  ...INDIAN_CURRICULUM_PART1,
  ...INDIAN_CURRICULUM_PART2,
};

export function getUnitItems(
  language: LanguageCode,
  unitId: string
): VocabItem[] {
  return CURRICULUM_BY_LANGUAGE[language].filter((item) => item.unitId === unitId);
}

export function getConceptInLanguage(
  language: LanguageCode,
  conceptId: string
): VocabItem | undefined {
  return CURRICULUM_BY_LANGUAGE[language].find(
    (item) => item.conceptId === conceptId
  );
}
