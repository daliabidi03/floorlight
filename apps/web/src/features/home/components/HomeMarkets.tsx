import { ClosingSection } from "./ClosingSection";
import { EconomySection } from "./EconomySection";
import { LearnSection } from "./LearnSection";
import { MarketsByClassSection } from "./MarketsByClassSection";
import { MarketSummarySection } from "./MarketSummarySection";
import { NewsSection } from "./NewsSection";
import { PlanetSection } from "./PlanetSection";
import { StrategiesSection } from "./StrategiesSection";

/**
 * La page sous le premier écran (ADR-033 D1) : le marché, ce qui bouge, la planète, les stratégies,
 * l'économie, les titres du jour, puis l'entrée dans la salle. Des compositions différentes, section
 * après section. Un fichier JavaScript à part, chargé à l'approche.
 */
export function HomeMarkets() {
  return (
    <>
      <MarketSummarySection />
      <MarketsByClassSection />
      <PlanetSection />
      <StrategiesSection />
      <EconomySection />
      <NewsSection />
      <LearnSection />
      <ClosingSection />
    </>
  );
}
