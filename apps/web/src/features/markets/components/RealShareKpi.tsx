import { formatRate } from "@/shared/i18n/format";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { OverviewFigure } from "./OverviewFigure";

/** Ce qui compte comme « réel », en une phrase (règle d'or 19, ADR-034). */
const REAL_EXPLANATION =
  "Réelle : officielle (BCT), différée (Yahoo Finance, avec son heure) ou calculée sur une courbe de taux officielle. Les autres sont simulées, faute de source gratuite et autorisée : leur bulle ⓘ dit pourquoi.";

/**
 * La part du catalogue entier dont la valeur affichée est réelle (EXT-60), quel que soit le filtre :
 * un chiffre de la vue d'ensemble des marchés (EXT-226, EXT-231). Le raccourci vers les instruments
 * simulés est dans l'en-tête de la page.
 */
export function RealShareKpi({ realShare }: { realShare: number | null }) {
  return (
    <OverviewFigure
      label="Valeurs réelles"
      value={realShare === null ? "—" : formatRate(realShare, 1)}
      // La bulle dit les trois sortes de valeurs réelles (officielles, différées, calculées)
      info={<InfoBubble code="data-mode" label="Valeurs réelles" context={REAL_EXPLANATION} />}
    />
  );
}
