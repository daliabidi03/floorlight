import type { ReactNode } from "react";

/**
 * Un chiffre de la vue d'ensemble des marchés (EXT-231) : libellé, valeur en chiffres à chasse
 * fixe, une ligne de contexte au plus, et sa bulle ⓘ s'il en a une.
 */
export function OverviewFigure({
  label,
  value,
  context,
  info,
}: {
  label: string;
  value: string;
  context?: ReactNode;
  info?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-4 py-3">
      <dt className="flex items-center gap-1 text-xs text-text-muted">
        {label}
        {info}
      </dt>
      <dd className="font-numeric text-xl leading-tight text-text">{value}</dd>
      {context !== undefined && <dd className="text-xs text-text-muted">{context}</dd>}
    </div>
  );
}
