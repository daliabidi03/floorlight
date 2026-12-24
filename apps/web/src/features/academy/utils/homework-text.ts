import { countOf, formatNumber } from "@/shared/i18n/format";
import type {
  HomeworkGradeResponse,
  HomeworkResultResponse,
} from "@/shared/lib/api/generated/core-api";

/** « 15,0 / 20 », ou « non rendu » : l'absence de quiz n'est pas un zéro (F-EXT-19). */
export function gradeText(grade: HomeworkGradeResponse): string {
  return grade.gradeOutOf20 === null
    ? "non rendu"
    : `${formatNumber(Number(grade.gradeOutOf20), 1)} / 20`;
}

/** « 12 élèves sur 30 ont rendu au moins un quiz ». */
export function handedInText(results: HomeworkResultResponse[]): string {
  const handedIn = results.filter((result) => result.grade.gradeOutOf20 !== null).length;
  return `${countOf(handedIn, "élève", "élèves")} sur ${formatNumber(results.length, 0)} avec au moins un quiz rendu.`;
}
