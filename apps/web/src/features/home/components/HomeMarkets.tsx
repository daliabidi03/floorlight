import { EconomySection } from "./EconomySection";
import { FloorlightSection } from "./FloorlightSection";
import { MarketsByClassSection } from "./MarketsByClassSection";
import { MarketSummarySection } from "./MarketSummarySection";
import { NewsSection } from "./NewsSection";
import { StrategiesSection } from "./StrategiesSection";

/**
 * Le portail de marché sous l'ouverture (refonte 2) : un fichier JavaScript à part, chargé juste
 * après elle, pour que le premier écran s'affiche sans l'attendre (ADR-015 D8).
 */
export function HomeMarkets() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-14 md:px-6 md:py-16">
      <MarketSummarySection />
      <MarketsByClassSection />
      <StrategiesSection />
      <EconomySection />
      <NewsSection />
      <FloorlightSection />
    </div>
  );
}
