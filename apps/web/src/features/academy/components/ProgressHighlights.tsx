import { formatPlainNumber } from "@/shared/i18n/format";
import type {
  ChallengesResponse,
  LearningProgressResponse,
} from "@/shared/lib/api/generated/core-api";
import { type KeyFigure, KeyFigures } from "@/shared/ui/KeyFigures";

/**
 * Ma progression d'un coup d'œil (EXT-114) : leçons validées, compétences acquises, badges gagnés,
 * en grands chiffres avant le détail. Des chiffres de l'API seulement ; les badges, si mon rôle
 * concourt dans l'Arène.
 */
export function ProgressHighlights({
  progress,
  badges,
}: {
  progress: LearningProgressResponse;
  badges: ChallengesResponse | null;
}) {
  const passed = progress.courses.reduce((sum, course) => sum + course.passedCount, 0);
  const total = progress.courses.reduce((sum, course) => sum + course.lessonCount, 0);
  const highlights: KeyFigure[] = [
    {
      label: "Leçons validées",
      value: formatPlainNumber(passed),
      of: `sur ${formatPlainNumber(total)}`,
    },
    { label: "Compétences acquises", value: formatPlainNumber(progress.skills.length), of: null },
    ...(badges === null
      ? []
      : [
          {
            label: "Badges gagnés",
            value: formatPlainNumber(badges.badgeCount),
            of: `sur ${formatPlainNumber(badges.challenges.length)}`,
          },
        ]),
  ];
  return <KeyFigures label="Ma progression en chiffres" figures={highlights} />;
}
