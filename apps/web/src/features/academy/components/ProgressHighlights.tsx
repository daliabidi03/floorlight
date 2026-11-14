import { formatPlainNumber } from "@/shared/i18n/format";
import type {
  ChallengesResponse,
  LearningProgressResponse,
} from "@/shared/lib/api/generated/core-api";

interface Highlight {
  label: string;
  value: string;
  of: string | null;
}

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
  const highlights: Highlight[] = [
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
  return (
    <section
      aria-label="Ma progression en chiffres"
      className="grid grid-cols-1 overflow-hidden rounded-card border border-border bg-surface-1 sm:grid-cols-3"
    >
      {highlights.map((highlight) => (
        <dl
          key={highlight.label}
          className="flex flex-col gap-1 border-b border-border px-5 py-4 last:border-b-0 sm:border-b-0 sm:border-l sm:first:border-l-0"
        >
          <dt className="text-sm text-text-muted">{highlight.label}</dt>
          <dd className="flex items-baseline gap-2">
            <span className="font-numeric text-3xl text-text">{highlight.value}</span>
            {highlight.of !== null && (
              <span className="text-sm text-text-muted">{highlight.of}</span>
            )}
          </dd>
        </dl>
      ))}
    </section>
  );
}
