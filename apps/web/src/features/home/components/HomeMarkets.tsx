import { EconomySection } from "./EconomySection";
import { MarketsByClassSection } from "./MarketsByClassSection";
import { MarketSummarySection } from "./MarketSummarySection";
import { NewsSection } from "./NewsSection";
import { StrategiesSection } from "./StrategiesSection";

/**
 * Le portail de marché sous l'ouverture (refonte 2, passe de design 3) : résumé des marchés, marchés
 * par classe, stratégies, économie, actualités. Un fichier JavaScript à part, chargé juste après
 * l'ouverture, pour que le premier écran s'affiche sans l'attendre (ADR-015 D8).
 */
export function HomeMarkets() {
  return (
    // Même écart sous l'ouverture qu'entre deux sections (critique de design, passe 3)
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 pt-12 pb-16 md:gap-24 md:px-6 md:pt-16 md:pb-24">
      <MarketSummarySection />
      <MarketsByClassSection />
      <StrategiesSection />
      <EconomySection />
      <NewsSection />
    </div>
  );
}
