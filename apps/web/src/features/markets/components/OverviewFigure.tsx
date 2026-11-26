import type { ReactNode } from "react";

import { CardHint } from "@/shared/ui/CardHint";

/**
 * Un chiffre de la vue d'ensemble des marchés (EXT-231) : libellé et valeur en chiffres à chasse
 * fixe ; son contexte, ou sa propre bulle, derrière ⓘ.
 */
export function OverviewFigure({
  label,
  value,
  context,
  info,
}: {
  label: string;
  value: string;
  context?: string;
  info?: ReactNode;
}) {
  return (
    // Une bande de 56 px au plus (EXT-242, B.4) : le libellé et la valeur ; la phrase de contexte
    // derrière ⓘ, à côté du libellé (la bulle de la page la remplace quand elle existe)
    <div className="flex min-w-0 flex-col justify-center gap-0.5 px-3 py-2">
      <dt className="flex items-center gap-1 text-xs whitespace-nowrap text-text-muted">
        {label}
        {info ?? (context !== undefined && <CardHint title={label} text={context} />)}
      </dt>
      <dd className="font-numeric text-lg leading-tight text-text">{value}</dd>
    </div>
  );
}
