import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";

import { useAdminBriefing } from "../hooks/useAdminBriefing";
import { adminReadings, type ReadingTone, sourceProblems } from "../utils/admin-readings";

const TONES: Record<ReadingTone, string> = {
  good: "text-gain-text",
  warning: "text-warning-text",
  bad: "text-loss-text",
  neutral: "text-text",
};

/**
 * L'état de la plateforme sur une bande, avant les marchés (audit du 23/12/2026) : services,
 * sources, clients, ordres et erreurs. Chaque relevé mène à l'écran où agir.
 */
export function AdminStatusStrip() {
  const { supervision, sources, statistics } = useAdminBriefing();
  const readings = adminReadings(supervision, statistics, sourceProblems(supervision, sources));
  return (
    <nav
      aria-label="État de la plateforme"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-3 xl:grid-cols-5"
    >
      {readings.map((reading) => (
        <Link
          key={reading.key}
          to={reading.action.to}
          title={reading.action.label}
          className="flex min-w-0 flex-col bg-surface-1 px-4 py-2.5 last:max-xl:col-span-2 hover:bg-surface-2 focus-visible:-outline-offset-2"
        >
          <span className="text-xs text-text-muted">{reading.label}</span>
          <span className={classNames("font-numeric text-lg font-medium", TONES[reading.tone])}>
            {reading.value}
          </span>
          <span
            data-truncatable=""
            title={reading.detail}
            className="truncate text-xs text-text-muted"
          >
            {reading.detail}
          </span>
        </Link>
      ))}
    </nav>
  );
}
