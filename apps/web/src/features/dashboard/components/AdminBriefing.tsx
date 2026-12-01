import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";
import { CardHint } from "@/shared/ui/CardHint";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { useAdminBriefing } from "../hooks/useAdminBriefing";
import {
  adminReadings,
  type ReadingTone,
  type SourceProblem,
  sourceProblems,
} from "../utils/admin-readings";

const TONES: Record<ReadingTone, string> = {
  good: "text-gain-text",
  warning: "text-warning-text",
  bad: "text-loss-text",
  neutral: "text-text",
};
const SHOWN_PROBLEMS = 4;

/** Les sources à revoir, nommées avec leur état ; les plus nombreuses comptées à la fin. */
function problemsText(problems: SourceProblem[]): string {
  const named = problems
    .slice(0, SHOWN_PROBLEMS)
    .map((problem) => `${problem.name} (${problem.state})`)
    .join(", ");
  const others = problems.length - SHOWN_PROBLEMS;
  return others > 0 ? `${named}, et ${String(others)} autres.` : `${named}.`;
}

/**
 * La plateforme en un coup d'œil (UI-02, ADR-036) : services, sources, clients actifs, ordres du
 * jour, erreurs. Les chiffres sont du texte, pas des tuiles ; chacun mène à l'écran où agir.
 */
export function AdminBriefing() {
  const { supervision, sources, statistics, areSourcesRead } = useAdminBriefing();
  const problems = sourceProblems(supervision, sources);
  const readings = adminReadings(supervision, statistics, problems);
  return (
    <section
      aria-labelledby="etat-plateforme"
      className="glass-pane flex flex-col gap-6 p-6 md:p-8"
    >
      <h2 id="etat-plateforme" className="text-lg">
        En un coup d'œil
      </h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 xl:grid-cols-5">
        {readings.map((reading) => (
          <div key={reading.key} className="flex min-w-0 flex-col gap-1">
            <dt className="flex items-center gap-1 text-sm text-text-muted">
              {reading.label}
              <InfoBubble code={reading.code} label={reading.label} />
              {/* Le chemin vers l'écran où agir, en icône : le relevé garde ses mots (EXT-243, B.8) */}
              <Link
                to={reading.action.to}
                aria-label={reading.action.label}
                title={reading.action.label}
                className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-field text-accent-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </dt>
            <dd
              className={classNames(
                "font-sans text-[clamp(2rem,6vw,2.5rem)] leading-none font-medium tracking-[-0.02em] tabular-nums",
                TONES[reading.tone],
              )}
            >
              {reading.value}
            </dd>
            <dd className="min-h-10 text-sm text-text-muted">{reading.detail}</dd>
          </div>
        ))}
      </dl>
      {areSourcesRead && problems.length > 0 && (
        // Le nombre reste visible ; les noms, souvent longs, sont derrière ⓘ (EXT-87). Il attend les
        // deux lectures : avant, il passait de 3 à 5 sous les yeux (EXT-241, V-22)
        <p className="flex items-center border-t border-[var(--hairline)] pt-4 text-sm text-text-muted">
          À revoir : {problems.length} {problems.length > 1 ? "sources" : "source"}
          <CardHint title="À revoir" text={problemsText(problems)} />
        </p>
      )}
    </section>
  );
}
