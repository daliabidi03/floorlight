import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";

import type { ReadingTone } from "../utils/admin-readings";

/** Un relevé de la bande : le chiffre, ce qu'il veut dire, l'écran où agir. */
export interface StatusReading {
  key: string;
  label: string;
  /** `null` pendant la lecture. */
  value: string | null;
  detail: string;
  tone: ReadingTone;
  action: { label: string; to: string };
}

const TONES: Record<ReadingTone, string> = {
  good: "text-gain-text",
  warning: "text-warning-text",
  bad: "text-loss-text",
  neutral: "text-text",
};
const COLUMNS: Record<number, string> = {
  4: "xl:grid-cols-4",
  5: "sm:grid-cols-3 xl:grid-cols-5",
};

/**
 * Ce qu'un rôle doit savoir avant les marchés, sur une bande (audit du 23/12/2026). Chaque relevé
 * mène à l'écran où agir.
 */
export function StatusStrip({ label, readings }: { label: string; readings: StatusReading[] }) {
  return (
    <nav
      aria-label={label}
      className={classNames(
        "grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border",
        COLUMNS[readings.length],
      )}
    >
      {readings.map((reading) => (
        <Link
          key={reading.key}
          to={reading.action.to}
          title={reading.action.label}
          className="flex min-w-0 flex-col bg-surface-1 px-4 py-2.5 odd:last:max-xl:col-span-2 hover:bg-surface-2 focus-visible:-outline-offset-2"
        >
          <span className="text-xs text-text-muted">{reading.label}</span>
          <span className={classNames("font-numeric text-lg font-medium", TONES[reading.tone])}>
            {reading.value ?? "…"}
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
