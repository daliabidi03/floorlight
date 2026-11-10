import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { useAdminBriefing } from "../hooks/useAdminBriefing";
import { adminReadings, type ReadingTone, sourceProblems } from "../utils/admin-readings";

const TONES: Record<ReadingTone, string> = {
  good: "text-gain-text",
  warning: "text-warning-text",
  bad: "text-loss-text",
  neutral: "text-text",
};
const SHOWN_PROBLEMS = 4;

/**
 * La plateforme en un coup d'œil (UI-02, ADR-036) : services, sources, clients actifs, ordres du
 * jour, erreurs. Les chiffres sont du texte, pas des tuiles ; chacun mène à l'écran où agir.
 */
export function AdminBriefing() {
  const { supervision, sources, statistics } = useAdminBriefing();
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
            </dt>
            <dd
              className={classNames(
                "font-display text-[clamp(2rem,6vw,2.5rem)] leading-none font-light lining-nums tabular-nums",
                TONES[reading.tone],
              )}
            >
              {reading.value}
            </dd>
            <dd className="min-h-10 text-sm text-text-muted">{reading.detail}</dd>
            <dd>
              <Link
                to={reading.action.to}
                className="text-sm font-medium text-accent-text underline-offset-4 hover:underline"
              >
                {reading.action.label}
              </Link>
            </dd>
          </div>
        ))}
      </dl>
      {problems.length > 0 && (
        <p className="border-t border-[var(--hairline)] pt-4 text-sm text-text-muted">
          À revoir :{" "}
          {problems
            .slice(0, SHOWN_PROBLEMS)
            .map((problem) => `${problem.name} (${problem.state})`)
            .join(", ")}
          {problems.length > SHOWN_PROBLEMS &&
            `, et ${String(problems.length - SHOWN_PROBLEMS)} autres`}
          .
        </p>
      )}
    </section>
  );
}
