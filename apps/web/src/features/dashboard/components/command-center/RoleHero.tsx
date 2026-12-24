import type { ReactNode } from "react";
import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/Skeleton";

import type { ReadingTone } from "../../utils/admin-readings";
import type { RoleOverview } from "../../utils/role-overview";
import { ZONE_LINK } from "./zone-styles";
import { ZoneHeading } from "./ZoneHeading";

const TONES: Record<ReadingTone, string> = {
  good: "text-gain-text",
  warning: "text-warning-text",
  bad: "text-loss-text",
  neutral: "text-text",
};
const COLUMNS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
};

/**
 * La carte vedette d'un rôle sans portefeuille (ADR-117), sur le modèle de « Votre position » : un
 * résultat dominant, une jauge, puis des chiffres qui mènent chacun à l'écran où agir.
 */
export function RoleHero({
  overview,
  badge,
  onRetry,
}: {
  overview: RoleOverview;
  badge?: ReactNode;
  /** Donné quand la lecture a échoué : la carte le dit et propose de relire. */
  onRetry?: (() => void) | undefined;
}) {
  const { title, link, main, gauge, cells } = overview;
  return (
    <section
      aria-labelledby="zone-role"
      className="hero-panel flex min-h-64 min-w-0 flex-col gap-4 overflow-hidden rounded-card border px-5 pt-4 lg:col-span-7"
    >
      <ZoneHeading id="zone-role" title={title}>
        <Link to={link.to} className={ZONE_LINK}>
          {link.label}
        </Link>
      </ZoneHeading>
      {onRetry !== undefined ? (
        <div className="flex flex-1 flex-col items-start justify-center gap-3 pb-5">
          <p className="text-sm text-text-muted">Données indisponibles pour le moment.</p>
          <Button size="sm" onClick={onRetry}>
            Réessayer
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-text-muted">{main.label}</p>
              {badge}
            </div>
            {main.value === null ? (
              <Skeleton className="h-10 w-48" />
            ) : (
              <p
                className={classNames(
                  "font-numeric text-[clamp(1.75rem,2.6vw,2.5rem)] leading-tight font-medium tracking-tight",
                  TONES[main.tone],
                )}
              >
                {main.value}
              </p>
            )}
            {main.detail !== "" && <p className="text-sm text-text-muted">{main.detail}</p>}
          </div>
          {gauge !== null && (
            <div className="flex flex-col gap-1.5">
              <p className="flex max-w-none justify-between gap-3 text-xs text-text-muted">
                <span>{gauge.label}</span>
                <span className="font-numeric text-text">{gauge.value}</span>
              </p>
              <span
                aria-hidden="true"
                className="flex h-2.5 overflow-hidden rounded-field bg-surface-2"
              >
                <span
                  className="bg-accent"
                  style={{ width: `${String(Math.min(Math.max(gauge.share, 0), 1) * 100)}%` }}
                />
              </span>
            </div>
          )}
          <ul
            className={classNames(
              "-mx-5 mt-auto grid gap-px border-t border-border bg-border",
              COLUMNS[cells.length],
            )}
          >
            {cells.map((cell) => (
              <li key={cell.key} className="flex min-w-0">
                <Link
                  to={cell.action.to}
                  title={cell.action.label}
                  className="flex min-w-0 flex-1 flex-col bg-surface-2 px-4 py-2.5 hover:underline focus-visible:-outline-offset-2"
                >
                  <span className="text-xs text-text-muted">{cell.label}</span>
                  <span className={classNames("font-numeric text-lg", TONES[cell.tone])}>
                    {cell.value ?? "…"}
                  </span>
                  <span className="text-xs text-text-muted">{cell.detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
