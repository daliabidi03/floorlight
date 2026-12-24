import { useLayoutEffect } from "react";

import { EconomyBand } from "./EconomyBand";
import { HomeFaq } from "./HomeFaq";
import { MarketsStage } from "./MarketsStage";
import { MarketSummaryBand } from "./MarketSummaryBand";
import { RevealStage } from "./RevealStage";
import { RiskFirstBand } from "./RiskFirstBand";
import { StatementBand } from "./StatementBand";
import { TunisiaStage } from "./TunisiaStage";

/**
 * La suite de l'accueil, sous l'ouverture (ADR-063 D10) : un script à part, chargé juste après le
 * premier affichage. L'ouverture et l'étage de l'application occupent tout le premier écran et plus : cette suite
 * arrive hors de la vue, sans décaler ce que le visiteur regarde. Une fois en place, elle le dit à
 * la page, qui mesure ses étages et observe ses éléments.
 */
export function HomeBelowFold({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady]);
  return (
    <>
      <StatementBand />
      <RiskFirstBand />
      <MarketsStage />
      <TunisiaStage />
      <MarketSummaryBand />
      <EconomyBand />
      <HomeFaq />
      <RevealStage />
    </>
  );
}
