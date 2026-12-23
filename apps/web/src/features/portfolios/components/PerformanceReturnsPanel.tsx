import { formatDate } from "@/shared/i18n/format";
import type { PortfolioPerformanceResponse } from "@/shared/lib/api/generated/core-api";
import { SidePanel } from "@/shared/ui/SidePanel";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { PERIOD_LABELS, performanceTakeaway } from "../utils/performance-curve";
import { PerformanceReturnsTable } from "./PerformanceReturnsTable";
import { RiskDataBadges } from "./RiskDataBadges";

/**
 * Le volet des rendements (EXT-243, A.2 n° 2) : le tableau complet, période par période, face à
 * l'indice, avec la méthode et les sources, hors de la page pour que les positions restent hautes.
 */
export function PerformanceReturnsPanel({
  performance,
  open,
  onOpenChange,
}: {
  performance: PortfolioPerformanceResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const takeaway = performanceTakeaway(performance);
  const youngerThan = performance.returns.find(
    (result) => result.isSinceStart && result.period !== "SINCE_START",
  );
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title="Rendements par période"
      description="Valeur du portefeuille chaque jour ouvré, aux clôtures, depuis l'ouverture ou la dernière réinitialisation ; l'indice de référence part de la même valeur."
    >
      <div className="flex flex-col gap-4">
        <RiskDataBadges risk={performance} />
        <PerformanceReturnsTable performance={performance} />
        {youngerThan !== undefined && (
          <p className="text-xs text-text-muted">
            Ouvert le {formatDate(youngerThan.startDay)} : à partir de{" "}
            {PERIOD_LABELS[youngerThan.period]}, lire « Depuis l'ouverture ».
          </p>
        )}
        {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
        {performance.benchmark.isClosestAvailable && (
          <p className="text-xs text-text-muted">
            Pas d'indice dans la devise du portefeuille : le plus proche est pris, sans l'effet du
            change.
          </p>
        )}
        {performance.sources.length > 0 && (
          <p className="text-xs text-text-muted">
            Sources :{" "}
            {performance.sources.map((source) => `${source.name} (${source.licence})`).join(" ; ")}
          </p>
        )}
      </div>
    </SidePanel>
  );
}
