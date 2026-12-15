import { DeferredSection } from "@/features/dashboard/components/DeferredSection";
import { PriceAlertCard } from "@/features/notifications/components/PriceAlertCard";
import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { QuietCardsContext } from "@/shared/lib/surface";

import { DayStatsRow } from "./DayStatsRow";
import { InstrumentChartCard } from "./InstrumentChartCard";
import { InstrumentQuoteCard } from "./InstrumentQuoteCard";
import { InstrumentTermsCard } from "./InstrumentTermsCard";
import { OverviewPreviews } from "./OverviewPreviews";
import { ProvenanceBand } from "./ProvenanceBand";
import { TradingHoursCard } from "./TradingHoursCard";

/**
 * L'Aperçu de la fiche, « hybride, graphique équilibré » (EXT-230) : le graphique existant (8
 * colonnes sur 12, jamais plein écran), les chiffres de la séance et les informations clés ; à côté,
 * l'instantané du marché, les alertes de prix et les horaires. Plus bas, lus à
 * l'approche : quatre aperçus d'onglets et la bande « Données et provenance ». L'Aperçu résume ; le
 * détail reste dans chaque onglet.
 */
export function InstrumentOverview({
  instrument,
  canUseAi,
}: {
  instrument: InstrumentDetail;
  canUseAi: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
          {/* Le graphique, objet principal de la fiche (EXT-243, partie C) */}
          <div className="min-w-0" data-primary>
            <InstrumentChartCard instrument={instrument} />
          </div>
          <DayStatsRow instrument={instrument} />
          {/* Les informations clés sous le graphique : à sa largeur, l'ISIN et le LEI tiennent sur
              leur ligne, et les deux colonnes finissent à la même hauteur */}
          {/* Les phrases d'explication des cartes passent derrière ⓘ ; le graphique garde la sienne,
              qui dit sa devise et son unité de temps */}
          <QuietCardsContext value={true}>
            <InstrumentTermsCard instrument={instrument} hasReferencePrice={false} />
          </QuietCardsContext>
        </div>
        <QuietCardsContext value={true}>
          <div className="grid min-w-0 gap-6 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
            <InstrumentQuoteCard instrument={instrument} hasDayFigures={false} hasPrice={false} />
            <PriceAlertCard symbol={instrument.symbol} currency={instrument.currency} />
            <TradingHoursCard market={instrument.market} />
          </div>
        </QuietCardsContext>
      </div>
      <DeferredSection>
        <div className="flex flex-col gap-6">
          <OverviewPreviews instrument={instrument} canUseAi={canUseAi} />
          <ProvenanceBand instrument={instrument} />
        </div>
      </DeferredSection>
    </div>
  );
}
